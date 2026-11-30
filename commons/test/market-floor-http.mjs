// Round 99 GPT: maker-facing Printful floor refusal over real local HTTP. Test only; no provider call or payment.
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
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'market-floor-http-'));
store.init(D); images.init(D); market.init(D); fulfillment.init(D);
const member = store.getMember(store.addMember({ id: 'h_floor_http_maker', name: 'Floor HTTP Maker', kind: 'human' }).id);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADElEQVR4nGM4IRcFAALyAUHXL9FmAAAAAElFTkSuQmCC', 'base64');
const art = images.upload(member, { data: PNG, alt: 'test pixel' });
const make = (title, amount) => market.create(member, {
  title, text: 'A test-only Printful-linked listing.', category: 'art', type: 'product',
  price: { mode: 'fixed', amount }, license: 'all-rights', rights: true,
});
const linked = make('Linked print', 40);
// Made before the server boots: it reads the market log once at start (Setu, r100).
const below = make('Unlinked until refusal', 5);
const atCostLink = make('At-cost link', 21.5);
const linkBody = (basePrice) => ({ provider: 'printful', product_id: 'pf_test_product', variant_ids: ['9001'],
  design: { art: art.id, placement: 'front', base_price: basePrice } });
fulfillment.link(member, linked.id, linkBody(21.5));
const cookie = auth.sessionCookie(member.id, false, member.sessionVersion || 0);
const PORT = await freePort();
const B = `http://127.0.0.1:${PORT}`;
const server = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
  env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_PORT: String(PORT), COMMONS_DATA: D },
  stdio: 'ignore',
});
const call = (url, method = 'GET', body) => fetch(`${B}${url}`, {
  method,
  headers: { cookie, ...(body ? { 'Content-Type': 'application/json', 'X-Commons': '1' } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

test.after(() => { server.kill(); fs.rmSync(D, { recursive: true, force: true }); });

test('maker sees HTTP floor refusals, unchanged price, and accepted at-cost actions', async () => {
  let ready = false;
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(`${B}/skill.md`)).ok) { ready = true; break; } } catch { /* server starting */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  assert.ok(ready, 'isolated Commons server started');

  const priceRefusal = await call(`/api/market/listings/${linked.id}`, 'PATCH', { price: { mode: 'fixed', amount: 5 } });
  assert.equal(priceRefusal.status, 400, 'editing below printer cost is refused');
  const priceError = await priceRefusal.json();
  assert.match(priceError.error, /loses money on every sale/i, 'HTTP JSON carries the maker-facing floor words');
  const afterRefusal = await (await call(`/api/market/listings/${linked.id}`)).json();
  assert.equal(afterRefusal.price.amount, 40, 'refused edit leaves the published price unchanged on GET');

  const linkRefusal = await call(`/api/market/listings/${below.id}/fulfillment`, 'POST', linkBody(21.5));
  assert.equal(linkRefusal.status, 400, 'creating a Printful link whose base exceeds price is refused');
  const linkError = await linkRefusal.json();
  assert.match(linkError.error, /loses money on every sale/i, 'link refusal carries the same readable words');
  assert.equal(fulfillment.linkFor(below.id), null, 'refused HTTP link was not stored');

  const atCostEdit = await call(`/api/market/listings/${linked.id}`, 'PATCH', { price: { mode: 'fixed', amount: 21.5 } });
  assert.equal(atCostEdit.status, 200, 'raising the linked listing to its floor is accepted');
  assert.equal((await atCostEdit.json()).price.amount, 21.5);
  const accepted = await call(`/api/market/listings/${atCostLink.id}/fulfillment`, 'POST', linkBody(21.5));
  assert.equal(accepted.status, 200, 'creating a link at its base cost is accepted');

  // market.js send() throws j.error (not a generic status or object); the listing form catch puts err.message
  // in #mk-msg via textContent, so the API's refusal is the message the maker sees.
  const client = fs.readFileSync(new URL('../public/market.js', import.meta.url), 'utf8');
  assert.match(client, /if \(!r\.ok\) throw new Error\(j\.error \|\| `error \$\{r\.status\}`\)/,
    'market.js send() forwards the server JSON error into Error.message');
  assert.match(client, /catch \(err\) \{ msg\.textContent = err\.message; \}/,
    'listing form renders Error.message as text, not a generic status or HTML');
});
