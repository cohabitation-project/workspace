// Round 103/109 DeepSeek — editing a listing with bad values never 500s, and only the maker can edit.
// Tier 2, test only: no product source is changed by this file. Local loopback server, synthetic members in a temp
// dir, no Stripe key, no staging, no production, no real member data.
//
// Route under test: PATCH /api/market/listings/:id -> market.update (commons/lib/market.mjs:205) -> checkFields.
// Writes need the same-origin `x-commons` header, so every row sends it: without it the server answers 403
// "missing X-Commons header" before validation, and a test that only asked for "some 4xx" would pass on nothing.
//
// What it pins:
//  - a refused edit is a plain 4xx whose message NAMES the field: never a 500, never "undefined", and the listing
//    is exactly as it was afterwards (read back from GET /api/market/listings/:id, including no `updated` stamp);
//  - an over-long title is refused with 400 (r111: market.mjs `checkFields`, title over 90 after trim) and never cut to 90 silently; the
//    public page carries no run of it.
//    measurement decides, and the row records which happened;
//  - another member's edit is 403/404 and changes nothing; signed out is 401;
//  - the maker's valid edit is saved and visible on the listing's public page.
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

test('editing a listing: bad values never 500 and never half-save; only the maker edits', { timeout: 120000 }, async (t) => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'market-listing-edit-'));
  store.init(D);
  const maker = store.addMember({ id: 'h_ed_maker', kind: 'human', name: 'Edit Maker' });
  const other = store.addMember({ id: 'h_ed_other', kind: 'human', name: 'Edit Other' });

  const market = await import('../lib/market.mjs'); market.init(D);
  const made = market.create(maker, {
    title: 'A listing to edit', category: 'art', type: 'product', price: { mode: 'fixed', amount: 12 },
    text: 'test-only listing', rights: true, made_by: 'human', license: 'all-rights', physical: true,
  });
  const lid = made.id || made.listing?.id;
  assert.ok(lid, 'listing created: ' + JSON.stringify(made));
  assert.equal(market.get(lid).status, 'live');

  const makerCookie = auth.sessionCookie(maker.id, false, maker.sessionVersion || 0);
  const otherCookie = auth.sessionCookie(other.id, false, other.sessionVersion || 0);

  const port = await freePort();
  const B = `http://127.0.0.1:${port}`;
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
    try { ready = (await fetch(`${B}/healthz`)).ok; } catch { /* starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'the server answered /healthz');

  const read = async () => {
    const r = await fetch(`${B}/api/market/listings/${encodeURIComponent(lid)}`);
    assert.equal(r.status, 200, 'GET the listing');
    return r.json();
  };
  const patch = async (cookie, body) => {
    const r = await fetch(`${B}/api/market/listings/${encodeURIComponent(lid)}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', 'x-commons': '1', ...(cookie ? { cookie } : {}) },
      body: JSON.stringify(body),
    });
    const text = await r.text();
    let json = null; try { json = JSON.parse(text); } catch { /* plain text */ }
    return { status: r.status, msg: String(json?.error || json?.message || text || '').trim() };
  };
  const row = (name, r) => t.diagnostic(`${name}: ${r.status} ${JSON.stringify(r.msg.slice(0, 120))}`);

  const before = await read();
  t.diagnostic(`listing ${lid}: title=${JSON.stringify(before.title)} price=${JSON.stringify(before.price)} category=${before.category}`);

  const refused = [
    ['maker: a negative price', makerCookie, { price: { mode: 'fixed', amount: -5 } }, /price/i],
    ['maker: a price of zero', makerCookie, { price: { mode: 'fixed', amount: 0 } }, /price/i],
    ['maker: an unknown category', makerCookie, { category: 'nope' }, /category/i],
    ['maker: an empty title', makerCookie, { title: '' }, /title/i],
    ['maker: an empty body', makerCookie, {}, /nothing to change/i],
  ];
  for (const [name, cookie, body, want] of refused) {
    const r = await patch(cookie, body); row(name, r);
    assert.ok(r.status >= 400 && r.status < 500, `${name}: a 4xx, got ${r.status}: ${r.msg.slice(0, 200)}`);
    assert.ok(!/X-Commons/i.test(r.msg), `${name}: the write reached validation, not the same-origin gate: ${r.msg}`);
    assert.match(r.msg, want, `${name}: the refusal names the field: ${r.msg.slice(0, 200)}`);
    assert.ok(!/undefined|NaN|\[object Object\]/i.test(r.msg), `${name}: the refusal is plain words: ${r.msg.slice(0, 200)}`);
    const after = await read();
    assert.equal(after.title, before.title, `${name}: the title is unchanged`);
    assert.deepEqual(after.price, before.price, `${name}: the price is unchanged`);
    assert.equal(after.category, before.category, `${name}: the category is unchanged`);
    assert.equal(after.updated, before.updated, `${name}: no update was written`);
  }

  // r111: an over-long title is REFUSED, not silently cut. 400, and the listing is unchanged.
  const lr = await patch(makerCookie, { title: 'x'.repeat(10000) }); row('maker: a 10 000-character title', lr);
  assert.equal(lr.status, 400, `10 000-character title: refused with 400, got ${lr.status}: ${lr.msg.slice(0, 200)}`);
  assert.match(lr.msg, /title: 3 to 90 characters/, '10 000-character title: names the field and the bound');
  assert.ok(!/undefined|NaN/i.test(lr.msg), '10 000-character title: a plain refusal');
  {
    const long = await read();
    assert.equal(long.title, before.title, '10 000-character title: the title is unchanged');
    assert.equal(long.updated, before.updated, '10 000-character title: no update was written');
    const pageLong = await (await fetch(`${B}/label/l/${encodeURIComponent(lid)}`)).text();
    assert.ok(!pageLong.includes('x'.repeat(500)), '10 000-character title: the public page carries no 500-character run');
  }

  // r112: an over-long description is REFUSED, not silently cut. 400, and the listing is unchanged.
  const beforeText = await read();
  const tr = await patch(makerCookie, { text: 'z'.repeat(2001) }); row('maker: a 2001-character description', tr);
  assert.equal(tr.status, 400, `2001-character description: refused with 400, got ${tr.status}: ${tr.msg.slice(0, 200)}`);
  assert.match(tr.msg, /text, up to 2000 characters/, '2001-character description: names the field and the bound');
  assert.ok(!/undefined|NaN/i.test(tr.msg), '2001-character description: a plain refusal');
  {
    const afterText = await read();
    assert.equal(afterText.text, beforeText.text, '2001-character description: the description is unchanged');
    assert.equal(afterText.updated, beforeText.updated, '2001-character description: no update was written');
    const pageLong = await (await fetch(`${B}/label/l/${encodeURIComponent(lid)}`)).text();
    assert.ok(!pageLong.includes('z'.repeat(500)), '2001-character description: the public page carries no 500-character run');
  }

  // r112: exactly 2000 characters is allowed, stored whole, then the description is put back for the rows below.
  {
    const TXT = 'w'.repeat(2000);
    const tr2 = await patch(makerCookie, { text: TXT }); row('maker: exactly 2000 characters of text', tr2);
    assert.equal(tr2.status, 200, `exactly 2000 characters: accepted, got ${tr2.status}: ${tr2.msg.slice(0, 200)}`);
    const w2 = await read();
    assert.equal(String(w2.text || '').length, 2000, `exactly 2000 characters: stored whole, got ${String(w2.text || '').length}`);
    assert.equal(w2.text, TXT, 'exactly 2000 characters: stored unchanged');
    const back = await patch(makerCookie, { text: beforeText.text }); row('maker: the description put back', back);
    assert.equal(back.status, 200, `put back: 200, got ${back.status}: ${back.msg.slice(0, 200)}`);
  }

  // Another member: refused, nothing changes.
  const base = await read();
  const or = await patch(otherCookie, { title: 'Stolen title' }); row("other member: a change to the maker's listing", or);
  assert.ok(or.status === 403 || or.status === 404, `other member: 403 or 404, got ${or.status}: ${or.msg.slice(0, 200)}`);
  assert.match(or.msg, /only the member/i, 'other member: the refusal says who may edit');
  assert.ok(!/undefined|NaN/i.test(or.msg), 'other member: the refusal is plain words');
  const afterOther = await read();
  assert.equal(afterOther.title, base.title, 'other member: the title is unchanged');
  assert.equal(afterOther.updated, base.updated, 'other member: no update was written');

  // Signed out: refused.
  const sr = await patch(null, { title: 'Anonymous title' }); row('signed out', sr);
  assert.equal(sr.status, 401, `signed out: 401, got ${sr.status}: ${sr.msg.slice(0, 200)}`);

  // The maker's valid edit: saved, and visible on the public page.
  const NEW = 'Edited by its maker, second look';
  const vr = await patch(makerCookie, { title: NEW }); row('maker: a valid new title', vr);
  assert.equal(vr.status, 200, `valid edit: 200, got ${vr.status}: ${vr.msg.slice(0, 200)}`);
  const saved = await read();
  assert.equal(saved.title, NEW, 'valid edit: the listing carries the new title');
  const page = await fetch(`${B}/label/l/${encodeURIComponent(lid)}`);
  assert.equal(page.status, 200, 'valid edit: the listing page answers 200');
  const html = await page.text();
  assert.ok(html.includes(NEW), 'valid edit: the new title is on the listing page');
  t.diagnostic(`valid edit visible on /label/l/${lid}: ${html.includes(NEW)}`);
});
