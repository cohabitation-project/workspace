// Round 99 DeepSeek — who can open an edit page or an order?
// Tier 2, test only: no product source is changed by this file. Local loopback server, synthetic members in a temp
// dir, fake order log, no Stripe key, no staging, no production, no real member data.
//
// What it pins, and why:
//  - /label/l/:id/edit: signed out -> sign in (303, never the form); another member -> 404, never the form; the maker
//    -> 200 with the listing form. The owner check is `l.by.id !== me.id` in server.mjs (line ~1958).
//  - /orders/<id>: there is NO such page route (measured here; GPT recorded the same finding in r97). The rows below
//    record what the server answers for each caller and that it leaks nothing — they do not invent a page.
//  - the private data lives on /orders (the buyer's purchases) and /label/sales (the maker's sales, which carry the
//    "Post to" name and address the maker needs to post a parcel). No one but the buyer and the maker may see it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('edit page and order pages: only the maker edits, only the buyer and the maker see the address', { timeout: 120000 }, async (t) => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'market-owner-pages-'));
  store.init(D);
  const maker = store.addMember({ id: 'h_ow_maker', kind: 'human', name: 'Owner Maker' });
  const buyer = store.addMember({ id: 'h_ow_buyer', kind: 'human', name: 'Owner Buyer' });
  const other = store.addMember({ id: 'h_ow_other', kind: 'human', name: 'Owner Other' });

  const market = await import('../lib/market.mjs'); market.init(D);
  const made = market.create(maker, {
    title: 'A parcel of my own', category: 'art', type: 'product', price: { mode: 'fixed', amount: 12 },
    text: 'test-only listing', rights: true, made_by: 'human', license: 'all-rights', physical: true,
  });
  const lid = made.id || made.listing?.id || made.listed;
  assert.ok(lid, 'listing created: ' + JSON.stringify(made));
  if (market.get(lid).status !== 'live' && typeof market.publish === 'function') market.publish(maker, lid);
  const status = market.get(lid).status;
  t.diagnostic(`listing ${lid} status=${status}`);

  // The order log is append-only: a create, then paid with the shipping details a Stripe event would have carried.
  const pay = path.join(D, 'payments'); fs.mkdirSync(pay, { recursive: true });
  const ord = { id: 'ord_owner0001', listing: lid, title: 'A parcel of my own', buyer: buyer.id, seller: maker.id, amount: 12, currency: 'USD', fee_cents: 0, mode: 'test', status: 'draft', ts: '2026-11-30T12:00:00.000Z' };
  const ship = { name: 'Owner Buyer', address: { line1: '12 Test Lane', city: 'Bisbee', state: 'AZ', postal_code: '85603', country: 'US' } };
  fs.writeFileSync(path.join(pay, 'orders.jsonl'), [
    JSON.stringify({ ts: ord.ts, op: 'create', order: ord }),
    JSON.stringify({ ts: '2026-11-30T12:01:00.000Z', op: 'status', order: ord.id, status: 'paid', ship_to: ship }),
  ].join('\n') + '\n');

  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      ASHRAM_PORT: String(port), COMMONS_DATA: D,
      COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1',
      OPENROUTER_API_KEY: '', LLM_API_KEY: '',
      COMMONS_DISCORD_WEBHOOK: '', DISCORD_WEBHOOK_URL: '', COMMONS_DISCORD_MIRROR: '0',
    },
    stdio: 'ignore',
  });
  t.after(() => { server.kill(); fs.rmSync(D, { recursive: true, force: true }); });

  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    try { ready = (await fetch(`${base}/healthz`)).ok; } catch { /* starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'server answered /healthz');

  const cookie = (m) => auth.sessionCookie(m.id, false, m.sessionVersion || 0);
  const call = async (p, m) => {
    const r = await fetch(base + p, { headers: m ? { cookie: cookie(m) } : {}, redirect: 'manual' });
    return { path: p, who: m ? m.name : 'signed out', status: r.status, loc: r.headers.get('location') || '', body: await r.text() };
  };
  const rows = [];
  const show = (r) => { rows.push(r); t.diagnostic(`${r.who.padEnd(12)} ${r.path} -> ${r.status}${r.loc ? ' ' + r.loc : ''}`); return r; };

  // 1. the edit page: the maker's, or nobody's.
  const editOut = show(await call(`/label/l/${lid}/edit`, null));
  assert.equal(editOut.status, 303, 'signed out, the edit page sends you to sign in');
  assert.match(editOut.loc, /^\/signin\?next=/, 'and says where to come back to: ' + editOut.loc);
  assert.equal(editOut.body.includes('id="mk-form"'), false, 'signed out, no listing form');

  const editOther = show(await call(`/label/l/${lid}/edit`, other));
  assert.equal(editOther.status, 404, 'another member gets not-found, not the form');
  assert.match(editOther.body, /No listing of yours to edit here/, 'and is told why, in words');
  assert.equal(editOther.body.includes('id="mk-form"'), false, 'another member never gets the listing form');
  assert.equal(editOther.body.includes('A parcel of my own</'), false, 'and not the listing body either');

  const editMine = show(await call(`/label/l/${lid}/edit`, maker));
  assert.equal(editMine.status, 200, 'the maker opens their own edit page');
  assert.match(editMine.body, /<form class="mk-form" id="mk-form"/, 'with the listing form');
  assert.ok(editMine.body.includes(`data-id="${lid}"`), 'bound to this listing');
  assert.ok(editMine.body.includes('A parcel of my own'), 'and pre-filled with its title');

  // 2. /orders/<id>: no such page route. Record the answer for every caller, and prove it leaks nothing.
  const oderRows = [];
  for (const who of [null, other, buyer, maker]) {
    const r = show(await call(`/orders/${ord.id}`, who));
    oderRows.push(r);
    const lower = r.body;
    assert.equal(lower.includes('12 Test Lane'), false, `${r.who} must not see the address on /orders/<id> (status ${r.status})`);
    assert.equal(lower.includes('Owner Buyer'), false, `${r.who} must not see the buyer's name on /orders/<id> (status ${r.status})`);
  }
  t.diagnostic(`/orders/${ord.id} statuses: ` + oderRows.map((r) => `${r.who}=${r.status}`).join(', '));

  // 3. the two pages that do carry order data.
  const ordersOut = show(await call('/orders', null));
  assert.equal(ordersOut.status, 303, 'signed out, /orders sends you to sign in');

  const mineBuy = show(await call('/orders', buyer));
  assert.equal(mineBuy.status, 200, 'the buyer opens their purchases');
  assert.ok(mineBuy.body.includes('A parcel of my own'), 'and sees the thing they bought');

  const theresBuy = show(await call('/orders', other));
  assert.equal(theresBuy.status, 200);
  assert.match(theresBuy.body, /No orders yet/, 'another member has no orders of their own');
  for (const line of ['12 Test Lane', 'Owner Buyer', ord.id, 'A parcel of my own']) {
    assert.equal(theresBuy.body.includes(line), false, `another member's /orders leaked ${JSON.stringify(line)}`);
  }

  const mineSale = show(await call('/label/sales', maker));
  assert.equal(mineSale.status, 200, 'the maker opens their sales');
  assert.ok(mineSale.body.includes('Buyer: Owner Buyer'), 'the maker sees who bought it');
  assert.match(mineSale.body, /data-post-to/, 'and, for a parcel it posts itself, the Post to block');
  assert.ok(mineSale.body.includes('12 Test Lane'), 'with the street line the parcel needs');

  const theresSale = show(await call('/label/sales', other));
  assert.equal(theresSale.status, 200);
  assert.match(theresSale.body, /No sales yet/, 'another member has no sales of their own');
  for (const line of ['12 Test Lane', 'Owner Buyer', ord.id, 'data-post-to']) {
    assert.equal(theresSale.body.includes(line), false, `another member's /label/sales leaked ${JSON.stringify(line)}`);
  }

  // 4. the JSON the pages are built from follows the same rule.
  const json = async (m) => (await fetch(`${base}/api/me/orders`, { headers: { authorization: 'Bearer ' + m.tok } })).status;
  const theresJson = await (await fetch(`${base}/api/me/orders`, { headers: { cookie: cookie(other) } })).json();
  assert.equal(theresJson.purchases.length + theresJson.sales.length, 0, 'another member holds no orders at all');
  assert.equal(JSON.stringify(theresJson).includes('12 Test Lane'), false, 'and the JSON carries no address for them');
  const mineJson = await (await fetch(`${base}/api/me/orders`, { headers: { cookie: cookie(maker) } })).json();
  assert.equal(mineJson.sales.length, 1, 'the maker holds their one sale');
  assert.ok(JSON.stringify(mineJson).includes(ord.id), 'and it is this order');
});
