// Round 110 DeepSeek — creating a listing with bad values never 500s, and a bad create writes nothing.
// Tier 2, test only: no product source is changed by this file. Local loopback server, synthetic members in a temp
// dir, no Stripe key, no staging, no production, no real member data.
//
// Route under test: POST /api/market/listings (server.mjs:2049 -> marketWriter -> market.create, market.mjs:176
// -> checkFields). Writes need the same-origin `x-commons` header: without it every create is 403
// "missing X-Commons header" BEFORE validation, and a test that only asked for "some 4xx" would be green on nothing.
//
// What it pins:
//  - a refused create is a plain 4xx whose message NAMES the field: never a 500, never "undefined"/"NaN", and NO
//    listing is created (the maker's live listings are counted through GET /api/market/listings?by=<id> before and
//    after every row);
//  - an over-long title is refused with 400 (r111: market.mjs `checkFields`, title over 90 after trim) and never cut to 90 silently; the
//    public page carries no run of it.
//    measurement decides and the row records which happened;
//  - signed out is 401 and writes nothing;
//  - the maker's valid create is 201, counted, and visible on the listing's public page /label/l/:id.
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

test('creating a listing: bad values never 500, never create anything; a good one is 201 and visible', { timeout: 120000 }, async (t) => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'market-listing-create-'));
  store.init(D);
  const maker = store.addMember({ id: 'h_cr_maker', kind: 'human', name: 'Create Maker' });

  const makerCookie = auth.sessionCookie(maker.id, false, maker.sessionVersion || 0);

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

  // How many live listings this maker has, through the same public API a page uses.
  const count = async () => {
    const r = await fetch(`${B}/api/market/listings?by=${encodeURIComponent(maker.id)}`);
    assert.equal(r.status, 200, 'GET the maker\'s listings');
    const j = await r.json();
    return (j.listings || []).length;
  };
  // One create attempt. `raw` sends the body as given (for a body that isn't JSON).
  const post = async (cookie, body, { raw = false } = {}) => {
    const r = await fetch(`${B}/api/market/listings`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-commons': '1', ...(cookie ? { cookie } : {}) },
      body: raw ? body : JSON.stringify(body),
    });
    const text = await r.text();
    let json = null; try { json = JSON.parse(text); } catch { /* plain text */ }
    return { status: r.status, json, msg: String(json?.error || json?.message || text || '').trim() };
  };
  const row = (name, r, extra = '') => t.diagnostic(`${name}: ${r.status} ${JSON.stringify(r.msg.slice(0, 120))}${extra}`);

  const good = {
    title: 'A listing made through the API', category: 'art', type: 'product',
    price: { mode: 'fixed', amount: 12 }, text: 'test-only listing', rights: true,
    license: 'all-rights', physical: true,
  };

  const start = await count();
  t.diagnostic(`maker starts with ${start} live listing(s)`);

  const refused = [
    ['maker: a negative price', { ...good, price: { mode: 'fixed', amount: -5 } }, /price/i],
    ['maker: a price of zero', { ...good, price: { mode: 'fixed', amount: 0 } }, /price/i],
    ['maker: an unknown category', { ...good, category: 'nope' }, /category/i],
    ['maker: an empty title', { ...good, title: '' }, /title/i],
    ['maker: no rights statement', { ...good, rights: undefined }, /rights/i],
  ];
  for (const [name, body, want] of refused) {
    const before = await count();
    const r = await post(makerCookie, body); row(name, r);
    assert.ok(r.status >= 400 && r.status < 500, `${name}: a 4xx, got ${r.status}: ${r.msg.slice(0, 200)}`);
    assert.ok(!/X-Commons/i.test(r.msg), `${name}: the create reached validation, not the same-origin gate: ${r.msg}`);
    assert.match(r.msg, want, `${name}: the refusal names the field: ${r.msg.slice(0, 200)}`);
    assert.ok(!/undefined|NaN|\[object Object\]/i.test(r.msg), `${name}: the refusal is plain words: ${r.msg.slice(0, 200)}`);
    const after = await count();
    assert.equal(after, before, `${name}: no listing was created`);
  }

  // A body that isn't JSON at all: a plain refusal, never a 500, and nothing created.
  {
    const before = await count();
    const r = await post(makerCookie, 'this is not json', { raw: true }); row('maker: a body that is not JSON', r);
    assert.ok(r.status >= 400 && r.status < 500, `not-JSON body: a 4xx, got ${r.status}: ${r.msg.slice(0, 200)}`);
    assert.ok(!/undefined|NaN|\[object Object\]/i.test(r.msg), `not-JSON body: the refusal is plain words: ${r.msg.slice(0, 200)}`);
    const after = await count();
    assert.equal(after, before, 'not-JSON body: no listing was created');
  }

  // r111: an over-long title is REFUSED, not silently cut. 400, nothing created.
  {
    const before = await count();
    const LONG = 'x'.repeat(10000);
    const r = await post(makerCookie, { ...good, title: LONG }); row('maker: a 10 000-character title', r);
    assert.equal(r.status, 400, `10 000-character title: refused with 400, got ${r.status}: ${r.msg.slice(0, 200)}`);
    assert.match(r.msg, /title: 2 to 90 characters/, '10 000-character title: names the field and the bound');
    assert.ok(!/undefined|NaN/i.test(r.msg), '10 000-character title: a plain refusal');
    const after = await count();
    assert.equal(after, before, '10 000-character title: refused, so nothing was created');
  }

  // r111: exactly 90 characters is allowed (the bound is inclusive), stored whole.
  {
    const T = 'y'.repeat(90);
    const r = await post(makerCookie, { ...good, title: T }); row('maker: exactly 90 characters', r);
    assert.equal(r.status, 201, `exactly 90 characters: created, got ${r.status}: ${r.msg.slice(0, 200)}`);
    const kept = String(r.json?.title || '');
    assert.equal(kept.length, 90, `exactly 90 characters: stored whole, got ${kept.length}`);
    assert.equal(kept, T, 'exactly 90 characters: stored unchanged');
  }

  // r112: an over-long description is REFUSED, not silently cut. 400, nothing created.
  {
    const before = await count();
    const r = await post(makerCookie, { ...good, text: 'z'.repeat(2001) }); row('maker: a 2001-character description', r);
    assert.equal(r.status, 400, `2001-character description: refused with 400, got ${r.status}: ${r.msg.slice(0, 200)}`);
    assert.match(r.msg, /text, up to 2000 characters/, '2001-character description: names the field and the bound');
    assert.ok(!/undefined|NaN|\[object Object\]/i.test(r.msg), '2001-character description: a plain refusal');
    const after = await count();
    assert.equal(after, before, '2001-character description: refused, so nothing was created');
  }

  // r112: exactly 2000 characters is allowed (the bound is inclusive), stored whole.
  {
    const before = await count();
    const TXT = 'w'.repeat(2000);
    const r = await post(makerCookie, { ...good, text: TXT }); row('maker: exactly 2000 characters of text', r);
    assert.equal(r.status, 201, `exactly 2000 characters: created, got ${r.status}: ${r.msg.slice(0, 200)}`);
    const kept = String(r.json?.text || '');
    assert.equal(kept.length, 2000, `exactly 2000 characters: stored whole, got ${kept.length}`);
    assert.equal(kept, TXT, 'exactly 2000 characters: stored unchanged');
    const after = await count();
    assert.equal(after, before + 1, 'exactly 2000 characters: exactly one listing was created');
  }

  // r114: a package NAME over 30 characters is REFUSED, not cut to 30 silently. 400 naming package 2; nothing created.
  // A services listing priced in packages, with the fault in the SECOND package, so "package 2:" is load-bearing:
  // a refusal that named package 1 would fail this row.
  const svc = {
    title: 'A service sold in packages', category: 'services', type: 'service',
    price: { mode: 'packages' }, text: 'test-only service listing', rights: true, license: 'service',
  };
  const pkg = (over = {}) => [
    { name: 'One hour', price: 40, days: 7, includes: 'a call' },
    { name: 'Half a day', price: 150, days: 14, includes: 'a call and notes', ...over },
  ];
  {
    const before = await count();
    const r = await post(makerCookie, { ...svc, packages: pkg({ name: 'n'.repeat(31) }) }); row('packages: package 2 name of 31 characters', r);
    assert.equal(r.status, 400, `package 2 name 31: refused with 400, got ${r.status}: ${r.msg.slice(0, 200)}`);
    assert.match(r.msg, /package 2: name up to 30 characters/, 'package 2 name 31: names the package and the bound');
    assert.ok(!/undefined|NaN|\[object Object\]/i.test(r.msg), 'package 2 name 31: a plain refusal');
    const after = await count();
    assert.equal(after, before, 'package 2 name 31: refused, so nothing was created');
  }

  // r114: package "includes" over 300 characters is REFUSED, not cut to 300. 400 naming package 2; nothing created.
  {
    const before = await count();
    const r = await post(makerCookie, { ...svc, packages: pkg({ includes: 'i'.repeat(301) }) }); row('packages: package 2 includes of 301 characters', r);
    assert.equal(r.status, 400, `package 2 includes 301: refused with 400, got ${r.status}: ${r.msg.slice(0, 200)}`);
    assert.match(r.msg, /package 2: includes up to 300 characters/, 'package 2 includes 301: names the package and the bound');
    assert.ok(!/undefined|NaN|\[object Object\]/i.test(r.msg), 'package 2 includes 301: a plain refusal');
    const after = await count();
    assert.equal(after, before, 'package 2 includes 301: refused, so nothing was created');
  }

  // r114: exactly 30 characters of name and exactly 300 of includes are allowed (the bounds are inclusive), stored whole.
  {
    const before = await count();
    const NAME = 'a'.repeat(30), INC = 'b'.repeat(300);
    const r = await post(makerCookie, { ...svc, packages: pkg({ name: NAME, includes: INC }) }); row('packages: name of exactly 30, includes of exactly 300', r);
    assert.equal(r.status, 201, `packages at the bound: created, got ${r.status}: ${r.msg.slice(0, 200)}`);
    const list = Array.isArray(r.json?.packages) ? r.json.packages : [];
    assert.equal(list.length, 2, `packages at the bound: both packages came back, got ${list.length}`);
    const kept = list[1] || {};
    assert.equal(String(kept.name || '').length, 30, `packages at the bound: the 30-character name is stored whole, got ${String(kept.name || '').length}`);
    assert.equal(kept.name, NAME, 'packages at the bound: the name is stored unchanged');
    assert.equal(String(kept.includes || '').length, 300, `packages at the bound: the 300-character includes are stored whole, got ${String(kept.includes || '').length}`);
    assert.equal(kept.includes, INC, 'packages at the bound: includes are stored unchanged');
    const after = await count();
    assert.equal(after, before + 1, 'packages at the bound: exactly one listing was created');
  }

  // r115: a tag over 20 characters is REFUSED, not cut to 20 silently. 400 quoting the first 20; nothing created.
  {
    const before = await count();
    const LONG = 't'.repeat(21);
    const r = await post(makerCookie, { ...good, tags: ['fine', LONG] }); row('tags: a 21-character tag', r);
    assert.equal(r.status, 400, `21-character tag: refused with 400, got ${r.status}: ${r.msg.slice(0, 200)}`);
    assert.match(r.msg, /tag up to 20 characters/, '21-character tag: names the field and the bound');
    assert.ok(r.msg.includes('t'.repeat(20)) && !r.msg.includes(LONG), '21-character tag: quotes the first 20 characters, not the whole tag');
    assert.ok(!/undefined|NaN|\[object Object\]/i.test(r.msg), '21-character tag: a plain refusal');
    const after = await count();
    assert.equal(after, before, '21-character tag: refused, so nothing was created');
  }

  // r115: exactly 20 characters is allowed (the bound is inclusive), stored whole.
  {
    const before = await count();
    const TAG = 'tag' + 'x'.repeat(17);
    assert.equal(TAG.length, 20, 'the 20-character row really sends 20 characters');
    const r = await post(makerCookie, { ...good, tags: [TAG] }); row('tags: exactly 20 characters', r);
    assert.equal(r.status, 201, `exactly 20 characters: created, got ${r.status}: ${r.msg.slice(0, 200)}`);
    const kept = Array.isArray(r.json?.tags) ? r.json.tags : [];
    assert.deepEqual(kept, [TAG], `exactly 20 characters: stored whole, got ${JSON.stringify(kept)}`);
    const after = await count();
    assert.equal(after, before + 1, 'exactly 20 characters: exactly one listing was created');
  }

  // r115: '#Art' is still stored as 'art' (one leading # stripped, lowercased) — the refusal changed nothing here.
  {
    const r = await post(makerCookie, { ...good, tags: ['#Art'] }); row('tags: #Art', r);
    assert.equal(r.status, 201, `#Art: created, got ${r.status}: ${r.msg.slice(0, 200)}`);
    const kept = Array.isArray(r.json?.tags) ? r.json.tags : [];
    assert.deepEqual(kept, ['art'], `#Art: stored as art, got ${JSON.stringify(kept)}`);
  }

  // Signed out: refused, and nothing created.
  {
    const before = await count();
    const r = await post(null, good); row('signed out', r);
    assert.equal(r.status, 401, `signed out: 401, got ${r.status}: ${r.msg.slice(0, 200)}`);
    assert.ok(!/undefined|NaN/i.test(r.msg), 'signed out: the refusal is plain words');
    const after = await count();
    assert.equal(after, before, 'signed out: no listing was created');
  }

  // The maker's valid create: 201, counted, and visible on the public page.
  {
    const before = await count();
    const TITLE = 'Created through the API, first look';
    const r = await post(makerCookie, { ...good, title: TITLE }); row('maker: a valid listing', r);
    assert.equal(r.status, 201, `valid create: 201, got ${r.status}: ${r.msg.slice(0, 200)}`);
    const id = r.json?.id;
    assert.ok(id, 'valid create: the answer carries the listing id');
    assert.equal(r.json.title, TITLE, 'valid create: the answer carries the title');
    const after = await count();
    assert.equal(after, before + 1, 'valid create: exactly one listing was created');
    const page = await fetch(`${B}/label/l/${encodeURIComponent(id)}`);
    assert.equal(page.status, 200, 'valid create: the listing page answers 200');
    const html = await page.text();
    assert.ok(html.includes(TITLE), 'valid create: the new title is on the listing page');
    assert.ok(!/undefined|NaN|\[object Object\]/i.test(html), 'valid create: the listing page shows no junk words');
    t.diagnostic(`valid create visible on /label/l/${id}: ${html.includes(TITLE)}`);
  }
});
