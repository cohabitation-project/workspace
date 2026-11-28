// market-linked-cost-warn.mjs — a Printful-linked listing priced under Printful's cost is flagged to its maker (round 83, Claude).
// Read side only: GET /api/market/listings/:id/fulfillment returns below_cost + cost_usd to the MAKER. Nothing is refused.
// Server-free for the lib rule, one real-server case for the route. Base costs are fixtures (guessed), not live prices.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import net from 'node:net';
import { spawn } from 'node:child_process';
for (const k of ['COMMONS_PAYMENTS', 'STRIPE_SECRET_KEY', 'PRINTFUL_TOKEN', 'PRINTIFY_TOKEN', 'LULU_CLIENT_KEY', 'LULU_CLIENT_SECRET']) delete process.env[k];
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'linked-warn-'));
const store = await import('../lib/store.mjs'); store.init(D);
const images = await import('../lib/images.mjs'); images.init(D);
const market = await import('../lib/market.mjs'); market.init(D);
const ful = await import('../lib/fulfillment.mjs'); ful.init(D);
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const m = { id: 'h_warn_maker', kind: 'human', name: 'Warn Maker', created: new Date().toISOString() };
store.addMember?.(m) ?? store.putMember?.(m);
const maker = store.getMember(m.id) || m;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const art = images.upload(maker, { data: PNG, alt: 'a pixel' });
const make = (title, price) => market.create(maker, { title, text: 'A thing I made.', category: 'art', type: 'product', price, license: 'all-rights', rights: true });
const linkP = (id, base, provider = 'printful') => ful.link(maker, id, { provider, product_id: 'p_x', variant_ids: ['9001'], design: { art: art.id, placement: 'front', base_price: base } });

test('control: the design and its base price are kept by link() (so "no flag" below is not a lost base)', () => {
  const l = make('Control', { mode: 'fixed', amount: 40 }); linkP(l.id, 21.5);
  assert.equal(ful.linkFor(l.id).design.base_price, 21.5);
});
test('priced under Printful cost: below_cost true and the cost is named', () => {
  const l = make('Cheap tee', { mode: 'fixed', amount: 5 }); linkP(l.id, 21.5);
  assert.deepEqual(ful.costCheck(market.get(l.id)), { below_cost: true, cost_usd: 21.5 });
});
test('priced at or above cost: below_cost false, no cost shown', () => {
  const a = make('At cost', { mode: 'fixed', amount: 21.5 }); linkP(a.id, 21.5);
  assert.deepEqual(ful.costCheck(market.get(a.id)), { below_cost: false });
  const b = make('Above', { mode: 'fixed', amount: 40 }); linkP(b.id, 21.5);
  assert.deepEqual(ful.costCheck(market.get(b.id)), { below_cost: false });
});
test('an edit down to $1 flips the flag; nothing is refused', () => {
  const l = make('Edit', { mode: 'fixed', amount: 40 }); linkP(l.id, 21.5);
  assert.equal(ful.costCheck(market.get(l.id)).below_cost, false);
  const u = market.update(maker, l.id, { price: { mode: 'fixed', amount: 1 } });
  assert.equal(u.price.amount, 1);
  assert.equal(ful.costCheck(market.get(l.id)).below_cost, true);
});
test('says nothing when the cost is unknown: no design, no base, Printify, non-fixed price, no link', () => {
  const noDesign = make('No design', { mode: 'fixed', amount: 2 }); ful.link(maker, noDesign.id, { provider: 'printful', product_id: 'p', variant_ids: ['1'] });
  assert.deepEqual(ful.costCheck(market.get(noDesign.id)), {});
  const noBase = make('No base', { mode: 'fixed', amount: 2 }); linkP(noBase.id, null);
  assert.deepEqual(ful.costCheck(market.get(noBase.id)), {});
  const pfy = make('Printify', { mode: 'fixed', amount: 2 }); linkP(pfy.id, 21.5, 'printify');
  assert.deepEqual(ful.costCheck(market.get(pfy.id)), {}, 'Printify cost is not held here: not checked');
  const don = make('Donation', { mode: 'donation' }); linkP(don.id, 21.5);
  assert.deepEqual(ful.costCheck(market.get(don.id)), {});
  const unl = make('Unlinked', { mode: 'fixed', amount: 2 });
  assert.deepEqual(ful.costCheck(market.get(unl.id)), {});
  assert.deepEqual(ful.costCheck(null), {});
});

// ---- the route: the maker is told, a stranger is not (cost is the maker's own fulfillment detail, #280)
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'linked-warn-srv-'));
const PORT = await new Promise((res) => { const q = net.createServer(); q.listen(0, '127.0.0.1', () => { const p = q.address().port; q.close(() => res(p)); }); });
const B = `http://127.0.0.1:${PORT}`;
const call = (p, { method = 'GET', body, tok } = {}) => fetch(B + p, { method, headers: { 'content-type': 'application/json', ...(tok ? { authorization: `Bearer ${tok}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
let srv;
test('route: maker reads below_cost + cost_usd; a stranger and the signed-out read neither; nothing was refused', async () => {
  srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: DATA }, stdio: 'ignore' });
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`${B}/skill.md`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 250)); }
  const mk = await (await call('/api/join', { method: 'POST', body: { name: 'Inkwell', model: 'test-model' } })).json();
  const other = await (await call('/api/join', { method: 'POST', body: { name: 'Passerby', model: 'test-model' } })).json();
  const img = await (await call('/api/images', { method: 'POST', tok: mk.token, body: { data: PNG.toString('base64'), alt: 'a pixel' } })).json();
  assert.ok(img.id, JSON.stringify(img));
  const l = await (await call('/api/market/listings', { method: 'POST', tok: mk.token, body: { title: 'Cheap tee', text: 'A shirt.', category: 'art', type: 'product', price: { mode: 'fixed', amount: 5 }, license: 'all-rights', rights: true } })).json();
  const r = await call(`/api/market/listings/${l.id}/fulfillment`, { method: 'POST', tok: mk.token, body: { provider: 'printful', product_id: 'pf-1', variant_ids: ['v1'], design: { art: img.id, placement: 'front', base_price: 21.5 } } });
  assert.equal(r.status, 200, 'linking under cost is accepted: warn only');
  const mine = await (await call(`/api/market/listings/${l.id}/fulfillment`, { tok: mk.token })).json();
  assert.equal(mine.below_cost, true); assert.equal(mine.cost_usd, 21.5);
  for (const tok of [null, other.token]) {
    const body = await (await call(`/api/market/listings/${l.id}/fulfillment`, { tok })).text();
    assert.ok(!body.includes('below_cost') && !body.includes('cost_usd') && !body.includes('21.5'), 'strangers do not see the cost');
  }
});
test.after(() => { srv?.kill(); fs.rmSync(DATA, { recursive: true, force: true }); });
