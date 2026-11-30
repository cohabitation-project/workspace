// Round 100 DeepSeek: the printer's cost is the maker's alone. Test only; no provider call, no payment, no real member.
// GET /api/market/listings/:id/fulfillment (server.mjs:2010-2017) answers the maker with the link and costCheck(l), and
// everyone else with a two-line summary. This pins that boundary: what the maker gets, and what the other two callers
// get instead, by key set AND by scanning the raw body for the values that would leak.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';
import * as images from '../lib/images.mjs';
import * as market from '../lib/market.mjs';
import * as fulfillment from '../lib/fulfillment.mjs';

for (const k of ['COMMONS_PAYMENTS', 'STRIPE_SECRET_KEY', 'PRINTFUL_TOKEN', 'PRINTIFY_TOKEN']) delete process.env[k];
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'market-fulfillment-private-'));
store.init(D); images.init(D); market.init(D); fulfillment.init(D);
const member = (id, name) => store.getMember(store.addMember({ id, name, kind: 'human' }).id);
const maker = member('h_ful_priv_maker', 'Fulfillment Maker');
const other = member('h_ful_priv_other', 'Fulfillment Other');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADElEQVR4nGM4IRcFAALyAUHXL9FmAAAAAElFTkSuQmCC', 'base64');
const art = images.upload(maker, { data: PNG, alt: 'test pixel' });

const BASE = 21.5;               // what the printer charges per item, in the link's design.base_price
const PRODUCT = 'pf_priv_product';
const VARIANT = '9001';
const l = market.create(maker, {
  title: 'Private cost print', text: 'A test-only Printful-linked listing.', category: 'art', type: 'product',
  price: { mode: 'fixed', amount: 40 }, license: 'all-rights', rights: true,
});
fulfillment.link(maker, l.id, { provider: 'printful', product_id: PRODUCT, variant_ids: [VARIANT],
  design: { art: art.id, placement: 'front', base_price: BASE } });
// All of this happens BEFORE spawn: the server reads the market and fulfillment logs once at start (Setu, r100).

const makerCookie = auth.sessionCookie(maker.id, false, maker.sessionVersion || 0);
const otherCookie = auth.sessionCookie(other.id, false, other.sessionVersion || 0);
const PORT = await freePort();
const B = `http://127.0.0.1:${PORT}`;
const server = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
  env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore',
});
test.after(() => { server.kill(); fs.rmSync(D, { recursive: true, force: true }); });

const get = (cookie) => fetch(`${B}/api/market/listings/${l.id}/fulfillment`, { headers: cookie ? { cookie } : {} });
const row = async (who, cookie) => {
  const r = await get(cookie); const text = await r.text();
  const body = JSON.parse(text);
  console.log(`${who}: status=${r.status} keys=${JSON.stringify(Object.keys(body).sort())}` +
    (body.release ? ` release.keys=${JSON.stringify(Object.keys(body.release).sort())}` : ''));
  return { status: r.status, body, text };
};

test('only the maker is answered with the printer cost and the design', async () => {
  let ready = false;
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(`${B}/skill.md`)).ok) { ready = true; break; } } catch { /* server starting */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  assert.ok(ready, 'isolated Commons server started');

  const mine = await row('maker', makerCookie);
  const theirs = await row('other member', otherCookie);
  const anon = await row('signed out', null);

  // Positive direction: the maker really is given the cost and the design. Without this, the two refusals below
  // would also be green on a site that tells nobody anything.
  assert.equal(mine.status, 200, 'the maker gets 200');
  assert.equal(mine.body.link?.provider, 'printful', 'the maker is answered with the link');
  assert.equal(mine.body.link?.design?.base_price, BASE, 'the maker is answered with the printer cost per item');
  assert.equal(mine.body.link?.product_id, PRODUCT, 'the maker is answered with the printer product id');
  assert.equal(mine.body.below_cost, false, 'the maker is told where the price stands against the floor');
  assert.ok(mine.body.release, 'the maker is answered with the release checklist');

  // The other two callers: a real summary (not an empty answer and not a 404), and nothing that is the maker's.
  for (const [who, r] of [['other member', theirs], ['signed out', anon]]) {
    assert.equal(r.status, 200, `${who}: the summary is public, not an error`);
    assert.deepEqual(Object.keys(r.body).sort(), ['linked', 'listing', 'release'],
      `${who}: the answer is exactly listing, linked and release`);
    assert.equal(r.body.listing, l.id, `${who}: the answer names the listing`);
    assert.equal(r.body.linked, true, `${who}: the answer says it is connected to a printer`);
    assert.deepEqual(Object.keys(r.body.release).sort(), ['steps_done', 'steps'],
      `${who}: the release is a progress count, not the checklist`);
    assert.equal(typeof r.body.release.steps, 'number', `${who}: the release total is a number`);
  }

  // Belt and braces on the raw body: a leak by value would survive any key rename.
  const leaks = [PRODUCT, VARIANT, art.id, String(BASE), BASE.toFixed(2), 'base_price', 'cost_usd', 'below_cost', 'design'];
  for (const [who, r] of [['other member', theirs], ['signed out', anon]]) {
    for (const bad of leaks) {
      assert.ok(!r.text.includes(bad), `${who}: the body does not carry ${JSON.stringify(bad)}`);
    }
  }
});
