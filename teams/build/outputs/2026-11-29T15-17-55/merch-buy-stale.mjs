// Checkout re-checks the price floor on a FRESH Printful read (round 90, Claude).
// quote() and the product page read the six-hour cache; startCheckout asks Printful again before any money moves.
//   - control: Printful unchanged, a Black M tee sells at $30 (one Stripe session, one order)
//   - Printful unreadable at that moment: 502 with Printful's own COLD sentence, no new session, no new order
//   - Printful's cost raised since the cache was filled (so quote() still says $30): 400 with the floor's sentence, none made
//   - a size's price moved under the buyer (an upcharge changed): 409 reload, none made
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');

test('checkout prices a printed product from a fresh Printful read', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'merch-buy-stale-'));
  const oldFetch = globalThis.fetch;
  Object.assign(process.env, { COMMONS_DATA: D, COMMONS_PAYMENTS: 'stripe', STRIPE_SECRET_KEY: 'sk_test_stale', STRIPE_WEBHOOK_SECRET: 'whsec_stale',
    PRINTFUL_TOKEN: 'pf-test', PRINTFUL_STORE_ID: '42', PRINTFUL_API_URL: 'https://printful.test', COMMONS_PUBLIC_URL: 'https://cohabi.test',
    PRINTFUL_PRODUCTS: JSON.stringify([{ key: 'tee', id: 71 }]), COMMONS_FEE_PERCENT: '0' });
  delete process.env.STRIPE_PUBLISHABLE_KEY; delete process.env.COMMONS_LIVE_PAYMENTS_APPROVED;
  const seen = { sessions: [] };
  let cost = 11.5, upcharge = 2.75, down = false;
  const ok = (j, status = 200) => ({ ok: status < 300, status, json: async () => j });
  const v = (id, color, size, price) => ({ id, name: `${color} / ${size}`, color, color_code: '#000', size, price: price.toFixed(2) });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url); const p = u.pathname;
    if (u.host === 'api.stripe.com') {
      if (p === '/v1/accounts' && init.method === 'POST') return ok({ id: 'acct_stale' });
      if (p === '/v1/account_links') return ok({ url: 'https://connect.stripe.test/onboard' });
      if (p === '/v1/accounts/acct_stale') return ok({ id: 'acct_stale', charges_enabled: true, payouts_enabled: true, details_submitted: true });
      if (p === '/v1/checkout/sessions') { seen.sessions.push(new URLSearchParams(String(init.body))); return ok({ id: 'cs_stale', url: 'https://checkout.stripe.test/pay' }); }
    }
    if (u.host === 'printful.test') {
      if (down) throw new TypeError('fetch failed');
      if (p === '/products/71') return ok({ result: { product: { id: 71, title: 'Unisex Staple T-Shirt | Bella + Canvas 3001', currency: 'USD', is_discontinued: false },
        variants: [v(4012, 'Black', 'M', cost), v(4013, 'Black', '2XL', cost + upcharge), v(4022, 'White', 'M', cost)] } });
      if (p === '/mockup-generator/printfiles/71') return ok({ result: { available_placements: { front: 'Front print' }, printfiles: [{ printfile_id: 1, width: 1800, height: 2400, dpi: 150 }],
        variant_printfiles: [4012, 4013, 4022].map((x) => ({ variant_id: x, placements: { front: 1 } })) } });
    }
    return ok({ error: { message: `unexpected request ${url}` } }, 404);
  };
  try {
    const store = await import('../lib/store.mjs'); store.init(D);
    const images = await import('../lib/images.mjs'); images.init?.(D);
    const market = await import('../lib/market.mjs'); market.init?.(D);
    const printful = await import('../lib/printful.mjs');
    const checkout = await import('../lib/checkout.mjs'); checkout.init(D);
    const fulfillment = await import('../lib/fulfillment.mjs'); fulfillment.init?.(D);
    const add = (m) => { store.addMember({ created: new Date().toISOString(), ...m }); return store.getMember(m.id); };
    const maker = add({ id: 'h_stale_maker', kind: 'human', name: 'Painter Two' });
    const buyer = add({ id: 'h_stale_buyer', kind: 'human', name: 'Tee Buyer' });
    const art = images.upload(maker, { data: PNG.toString('base64'), alt: 'a spiral sun', credit: 'Painter Two' });
    const l = market.create(maker, { title: 'Spiral Sun', text: 'A painting.', category: 'art', type: 'product', price: { mode: 'quote' }, license: 'all-rights', rights: true, images: [art.id] });
    const id = l.id || l.listing?.id;
    const dir = path.join(D, 'merch'); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'sets.json'), JSON.stringify({ [id]: { listing: id, by: maker.id, art: art.id, items: { tee: {
      title: 'Unisex Staple T-Shirt | Bella + Canvas 3001', status: 'approved', colors: ['Black', 'White'], sizes: [], price: 30,
      pos: { scale: 0.6, x: 0.5, y: 0.3, rot: 0 }, photos: {}, queue: [], tasks: {}, errors: {} } } } }));
    const merchsets = await import('../lib/merchsets.mjs'); merchsets.init(D);
    assert.equal((await printful.products()).length, 1, 'the stand-in catalogue loaded (this fills the cache at cost 11.50)');
    await checkout.startPayoutAccount(maker, { base: 'https://cohabi.test' });
    assert.equal((await checkout.refreshAccount(maker)).status, 'verified');
    const pick = { merch: { product: 'tee', color: 'Black', size: 'M' } };
    const base = { base: 'https://cohabi.test' };

    // control
    const s1 = await checkout.startCheckout(buyer, id, pick, base);
    assert.equal(checkout.order(s1.order).amount, 30);
    assert.equal(seen.sessions.length, 1); const n1 = checkout.orders().length; assert.equal(n1, 1);

    // Printful unreadable right now: this case runs BEFORE the raised-cost one, because a fresh read refreshes the cache.
    down = true;
    await assert.rejects(() => checkout.startCheckout(buyer, id, pick, base), (e) => { assert.equal(e.status, 502); assert.equal(e.message, printful.COLD); return true; });
    assert.equal(seen.sessions.length, 1, 'no Stripe session when Printful could not be asked');
    assert.equal(checkout.orders().length, n1, 'no order when Printful could not be asked');
    down = false;

    // Cost raised since the cache was filled: the page (cache) still says $30 and payable, the fresh read refuses.
    cost = 29.82;
    const qs = checkout.quote(id, pick); assert.equal(qs.amount, 30); assert.equal(qs.payable, true, 'the cached quote is stale on purpose');
    await assert.rejects(() => checkout.startCheckout(buyer, id, pick, base), (e) => { assert.equal(e.status, 400); assert.match(e.message, /The lowest price that pays you/); return true; });
    assert.equal(seen.sessions.length, 1, 'no Stripe session at a price that loses the maker money');
    assert.equal(checkout.orders().length, n1, 'no order at a price that loses the maker money');

    // A size's price moved under the buyer: 2XL quoted at $32.75 from the cache, Printful now charges a bigger upcharge.
    cost = 11.5; await printful.products({ fresh: true }); // cache back to the normal cost
    upcharge = 5;
    const big = { merch: { product: 'tee', color: 'Black', size: '2XL' } };
    assert.equal(checkout.quote(id, big).amount, 32.75, 'the cached quote still shows the old 2XL price');
    await assert.rejects(() => checkout.startCheckout(buyer, id, big, base), (e) => { assert.equal(e.status, 409); assert.match(e.message, /Reload the page/); return true; });
    assert.equal(seen.sessions.length, 1); assert.equal(checkout.orders().length, n1);
  } finally {
    globalThis.fetch = oldFetch;
    fs.rmSync(D, { recursive: true, force: true });
  }
});
