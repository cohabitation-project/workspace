// market-linked-floor.mjs — can a listing LINKED to a printer be priced below that printer's cost?  (Round 82, Claude)
// Server-free. Round 98: PRINTFUL is now refused below cost (fulfillment.link and, through market.setPriceGuard, market.update).
// Printify and Lulu are not: no cost source in code, so their rows still assert TODAY's behaviour and stay test.todo. Where today's behaviour is a loss, the case is a `test.todo` named
// with the loss in cents, so the file is green and the gap is on record. Base costs below are fixtures (labelled
// guessed), not live provider prices. Code read: commons/lib/fulfillment.mjs link() ~:60, bookPriceFloor ~:207
// (used only by the advisory quote route, server.mjs ~:1830), commons/lib/market.mjs checkPrice() ~:97 (min $1).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

for (const k of ['COMMONS_PAYMENTS', 'STRIPE_SECRET_KEY', 'STRIPE_RESTRICTED_KEY', 'PRINTFUL_TOKEN', 'PRINTIFY_TOKEN',
  'LULU_CLIENT_KEY', 'LULU_CLIENT_SECRET', 'LULU_API_URL', 'LULU_LIVE']) delete process.env[k];

const D = fs.mkdtempSync(path.join(os.tmpdir(), 'linked-floor-'));
const store = await import('../lib/store.mjs'); store.init(D);
const images = await import('../lib/images.mjs'); images.init(D);
const market = await import('../lib/market.mjs'); market.init(D);
const ful = await import('../lib/fulfillment.mjs'); ful.init(D);
test.after(() => fs.rmSync(D, { recursive: true, force: true }));

const m = { id: 'h_floor_maker', kind: 'human', name: 'Floor Maker', created: new Date().toISOString() };
store.addMember?.(m) ?? store.putMember?.(m);
const maker = store.getMember(m.id) || m;

const BASE = { printful: 21.50, printify: 18.00, lulu: 6.20 }; // USD, GUESSED fixtures: the printer's cost to us per item
const make = (title, amount, category = 'art') => market.create(maker, { title, text: 'A thing I made.', category, type: 'product',
  price: { mode: 'fixed', amount }, license: 'all-rights', rights: true });
const loss = (price, base) => Math.round((base - price) * 100); // cents the maker/co-op is out per sale, before card fees (a LOWER bound)

test('control: the link and the price paths work, so a "no refusal" below is not a broken harness', () => {
  const l = make('Control tee', 40);
  const k = ful.link(maker, l.id, { provider: 'printful', product_id: 'p1', variant_ids: ['4012'] });
  assert.equal(k.provider, 'printful');
  assert.equal(market.get(l.id).price.amount, 40);
  assert.throws(() => make('Zero price', 0), (e) => e.status === 400); // the one price rule that exists: $1 to $100000
});

for (const [provider, base] of Object.entries(BASE)) {
  const link = (id) => ful.link(maker, id, provider === 'lulu'
    ? { provider, product_id: 'item_x', sku: '0600X0900.BW.STD.PB.060UW444.MXX' }
    : { provider, product_id: 'p_x', variant_ids: ['9001'] });

  test(`${provider}: TODAY linking is accepted whatever the listing's price (listed at $5, printer cost $${base})`, () => {
    const l = make(`${provider} cheap`, 5, provider === 'lulu' ? 'writing' : 'art');
    const k = link(l.id);
    assert.equal(k.provider, provider);
    assert.equal(market.get(l.id).price.amount, 5);
    assert.equal(ful.plan({ id: 'o1', listing: l.id, ship_to: null, quantity: 1 }).provider, provider); // it will be sent as linked
  });

  test(`${provider}: TODAY a linked listing's price can be edited down to $1 (the site minimum)`, () => {
    const l = make(`${provider} edit`, 60, provider === 'lulu' ? 'writing' : 'art');
    link(l.id);
    const u = market.update(maker, l.id, { price: { mode: 'fixed', amount: 1 } });
    assert.equal(u.price.amount, 1);
    assert.ok(ful.linkFor(l.id), 'link survives the edit; nothing re-checks it');
  });

  // The behaviour we WANT is a refusal (or at least a warning to the maker). Printful is done below; these two have no cost source in code.
  if (provider !== 'printful') test.todo(`${provider}: no cost source in code, so a linked listing priced at $1 is not refused: it loses at least ${loss(1, base)} cents per sale on printer cost alone (printer cost $${base}) — refuse, or warn the maker`);
}

test('bookPriceFloor exists for Lulu but nothing in create/update/link calls it: it is advisory', () => {
  const floor = ful.bookPriceFloor(BASE.lulu, 3.9, 0.75);
  assert.ok(floor > BASE.lulu, `floor ${floor} is a real number above print cost`);
  const l = make('Book under floor', 1, 'writing');
  ful.link(maker, l.id, { provider: 'lulu', product_id: 'item_y', sku: '0600X0900.BW.STD.PB.060UW444.MXX' });
  assert.ok(market.get(l.id).price.amount < floor, `listing at $1 is under the book floor $${floor} and is still linked`);
  assert.throws(() => ful.bookPriceFloor(0), (e) => e.status === 400); // the helper itself does refuse nonsense input
});

// ---- Round 98: Printful is refused below cost. A second maker with a different picture: the first maker is near the
// 10-listings-a-day cap, and the same picture bytes would be shared.
const PNG2 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGM4IRcFAALyAUHXL9FmAAAAAElFTkSuQmCC', 'base64');
const m2 = { id: 'h_floor_maker2', kind: 'human', name: 'Floor Maker Two', created: new Date().toISOString() };
store.addMember?.(m2) ?? store.putMember?.(m2);
const maker2 = store.getMember(m2.id) || m2;
const art2 = images.upload(maker2, { data: PNG2, alt: 'a pink pixel' });
const make2 = (title, price) => market.create(maker2, { title, text: 'A thing I made.', category: 'art', type: 'product', price, license: 'all-rights', rights: true });
const pf = (id, base) => ful.link(maker2, id, { provider: 'printful', product_id: 'p_x', variant_ids: ['9001'], design: { art: art2.id, placement: 'front', base_price: base } });
const PF = BASE.printful;

test('printful: linking at $5 with printer cost $21.50 is refused (400, both prices named) and nothing is linked', () => {
  const l = make2('Cheap tee', { mode: 'fixed', amount: 5 });
  assert.throws(() => pf(l.id, PF), (e) => e.status === 400 && /At \$5\.00 this loses money on every sale: the printer charges \$21\.50\. Set at least \$21\.50\./.test(e.message));
  assert.equal(ful.linkFor(l.id), null);
});
test('printful: linking at exactly cost, and above it, is accepted', () => {
  const a = make2('At cost', { mode: 'fixed', amount: PF }); assert.equal(pf(a.id, PF).provider, 'printful');
  const b = make2('Above cost', { mode: 'fixed', amount: 40 }); assert.equal(pf(b.id, PF).design.base_price, PF);
});
test('printful: editing a linked listing down below cost is refused, the price and the link are unchanged; at cost is allowed', () => {
  const l = make2('Edit tee', { mode: 'fixed', amount: 40 }); pf(l.id, PF);
  assert.throws(() => market.update(maker2, l.id, { price: { mode: 'fixed', amount: 1 } }), (e) => e.status === 400 && /Set at least \$21\.50/.test(e.message));
  assert.equal(market.get(l.id).price.amount, 40);
  assert.ok(ful.linkFor(l.id));
  assert.equal(market.update(maker2, l.id, { price: { mode: 'fixed', amount: PF } }).price.amount, PF);
  assert.equal(market.update(maker2, l.id, { title: 'Edit tee, renamed' }).title, 'Edit tee, renamed'); // a non-price edit is never blocked
});
test('printful: an unknown cost or a non-fixed price is not refused (unknown is not a loss); an unlinked listing is free to be $1', () => {
  const noBase = make2('No base', { mode: 'fixed', amount: 2 }); assert.equal(pf(noBase.id, null).provider, 'printful');
  const don = make2('Donation tee', { mode: 'donation' }); assert.equal(pf(don.id, PF).provider, 'printful');
  const free = make2('Unlinked', { mode: 'fixed', amount: 40 }); assert.equal(market.update(maker2, free.id, { price: { mode: 'fixed', amount: 1 } }).price.amount, 1);
});
