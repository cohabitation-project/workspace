// Round 101 DeepSeek: the public listing read carries no printer cost. Test only; no provider call, no payment, no real member.
// My r100 test pins GET /api/market/listings/:id/fulfillment (server.mjs:2010-2017). This is the same guard at the other
// door: GET /api/market/listings (server.mjs:1962, the index) and GET /api/market/listings/:id (server.mjs:1963, the bare
// listing). Both are public and neither goes through the owner gate, so if the printer's cost, the printer's product, or
// the design ever rides along in the listing object, it leaks to everybody. The test scans the RAW body of both routes
// for the maker's values, for three callers, and proves the cost exists by fetching it as the maker through the one route
// that is allowed to answer with it.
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
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'market-listing-private-'));
store.init(D); images.init(D); market.init(D); fulfillment.init(D);
const member = (id, name) => store.getMember(store.addMember({ id, name, kind: 'human' }).id);
const maker = member('h_lst_priv_maker', 'Listing Maker');
const other = member('h_lst_priv_other', 'Listing Other');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADElEQVR4nGM4IRcFAALyAUHXL9FmAAAAAElFTkSuQmCC', 'base64');
const art = images.upload(maker, { data: PNG, alt: 'test pixel' });

const BASE = 21.5;                          // what the printer charges per item: the link's design.base_price
const PRODUCT = 'pf_r101privateproduct';
const VARIANT = 'r101privatevariant9001';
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

// Values that belong to the maker alone. A listing may print its own title, price and id; none of these.
const TOKENS = [PRODUCT, VARIANT, art.id, String(BASE), BASE.toFixed(2), 'base_price', 'cost_usd', 'below_cost', 'design'];
const hits = (text) => TOKENS.filter((t) => text.includes(t));

const getText = async (url, cookie) => {
  const r = await fetch(`${B}${url}`, { headers: cookie ? { cookie } : {} });
  return { status: r.status, text: await r.text() };
};

test('the public listing read carries no printer cost, printer product or design', async () => {
  let ready = false;
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(`${B}/skill.md`)).ok) { ready = true; break; } } catch { /* server starting */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  assert.ok(ready, 'isolated Commons server started');

  // The cost is real and readable by the one caller allowed to see it. Without this, every refusal below would also be
  // green on a site where the link was never stored at all.
  const mine = await getText(`/api/market/listings/${l.id}/fulfillment`, makerCookie);
  assert.equal(mine.status, 200, 'the maker reads the fulfillment route');
  assert.equal(JSON.parse(mine.text).link?.design?.base_price, BASE, 'the maker is answered with the printer cost per item');

  const callers = [['signed out', null], ['other member', otherCookie], ['maker', makerCookie]];
  for (const [who, cookie] of callers) {
    for (const [route, url] of [['index', '/api/market/listings'], ['item', `/api/market/listings/${l.id}`]]) {
      const r = await getText(url, cookie);
      assert.equal(r.status, 200, `${who} / ${route}: answers 200`);
      let body; try { body = JSON.parse(r.text); } catch { body = null; }
      assert.ok(body, `${who} / ${route}: the body is JSON`);
      const keys = route === 'item' ? Object.keys(body).sort() : Object.keys(body).sort();
      const found = hits(r.text);
      console.log(`${who} / ${route}: status=${r.status} keys=${JSON.stringify(keys)}` +
        (route === 'index' ? ` listings=${Array.isArray(body.listings) ? body.listings.length : '—'}` : '') +
        ` leaks=${JSON.stringify(found)}`);
      if (who !== 'maker') {
        assert.deepEqual(found, [], `${who} / ${route}: the body carries none of the maker's printer values`);
      }
    }
  }

  // The index really is this listing's index, and the item really is this listing: an empty or wrong answer would make
  // the scans above vacuous.
  const idx = JSON.parse((await getText('/api/market/listings', null)).text);
  assert.ok(Array.isArray(idx.listings) && idx.listings.some((x) => x.id === l.id), 'the index carries the listing');
  const item = JSON.parse((await getText(`/api/market/listings/${l.id}`, null)).text);
  assert.equal(item.id, l.id, 'the public item read is this listing');
  assert.equal(item.price?.amount, 40, 'the public item read carries the price the buyer pays');
});
