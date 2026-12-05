// checkout-shipping.mjs (Dec 5, Geoffrey: "$11 plus shipping… that goes for anybody"). A book Lulu prints is quoted fresh
// at checkout: the buyer pays the price + Lulu's own shipping as its own line, and the co-op keeps exactly what Lulu will
// bill it (print + fulfillment + shipping) plus the card fee. 'included' charges no shipping line but still holds Lulu's
// bill. A maker who posts it themselves sets a flat amount. A price that can't cover Lulu is refused before any money
// moves. Listings with no shipping setting behave exactly as before. In-process stand-ins for Stripe and Lulu; no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';

test('shipping at checkout, and the co-op keeps what Lulu bills it', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-'));
  const oldFetch = globalThis.fetch;
  Object.assign(process.env, { COMMONS_DATA: D, COMMONS_PAYMENTS: 'stripe', STRIPE_SECRET_KEY: 'sk_test_ship', STRIPE_WEBHOOK_SECRET: 'whsec_ship',
    LULU_CLIENT_KEY: 'k', LULU_CLIENT_SECRET: 's', LULU_API_URL: 'https://lulu.test', COMMONS_PUBLIC_URL: 'https://cohabi.test', COMMONS_FEE_PERCENT: '0' });
  for (const k of ['STRIPE_PUBLISHABLE_KEY', 'COMMONS_LIVE_PAYMENTS_APPROVED', 'LULU_LIVE']) delete process.env[k];
  const sessions = []; // every Stripe checkout session body, decoded
  const ok = (j, status = 200) => ({ ok: status < 300, status, json: async () => j });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url); const p = u.pathname;
    if (u.host === 'api.stripe.com') {
      if (p === '/v1/accounts' && init.method === 'POST') return ok({ id: 'acct_sh' });
      if (p === '/v1/account_links') return ok({ url: 'https://connect.stripe.test/o' });
      if (p === '/v1/accounts/acct_sh') return ok({ id: 'acct_sh', charges_enabled: true, payouts_enabled: true, details_submitted: true });
      if (p === '/v1/checkout/sessions') { sessions.push(Object.fromEntries(new URLSearchParams(String(init.body)))); return ok({ id: 'cs_' + sessions.length, url: 'https://checkout.stripe.test/pay' }); }
    }
    if (u.host === 'lulu.test') {
      if (/token/.test(p)) return ok({ access_token: 't' });
      if (p === '/print-job-cost-calculations/') return ok({ line_item_costs: [{ total_cost_excl_discounts: '3.39' }], fulfillment_cost: { total_cost_excl_tax: '0.75' }, shipping_cost: { total_cost_excl_tax: '5.69' }, total_cost_excl_tax: '9.83', currency: 'USD' });
    }
    return ok({ error: { message: 'unexpected ' + url } }, 404);
  };
  try {
    const store = await import('../lib/store.mjs'); store.init(D);
    const market = await import('../lib/market.mjs'); market.init?.(D);
    const checkout = await import('../lib/checkout.mjs'); checkout.init(D);
    const fulfillment = await import('../lib/fulfillment.mjs'); fulfillment.init?.(D);
    const add = (m) => { store.addMember({ created: new Date().toISOString(), ...m }); return store.getMember(m.id); };
    const maker = add({ id: 'h_sh_maker', kind: 'human', name: 'Anomaly 01' }), buyer = add({ id: 'h_sh_buyer', kind: 'human', name: 'Buyer' });
    await checkout.startPayoutAccount(maker, { base: 'https://cohabi.test' }); await checkout.refreshAccount(maker);
    const mk = (title, price, extra = {}) => { const l = market.create(maker, { title, text: 'x', category: 'writing', type: 'product', price: { mode: 'fixed', amount: price }, license: 'all-rights', rights: true, ...extra }); return l.id || l.listing?.id; };
    const SKU = '0600X0900BWSTDPB060UW444MXX';
    const book = (title, price, extra, pages = 56) => { const id = mk(title, price, extra); fulfillment.link(maker, id, { provider: 'lulu', product_id: id, sku: SKU, pages, cover_url: '/files/c', interior_url: '/files/i' }); return id; };
    const BASE = { base: 'https://cohabi.test' };
    const lines = (s) => Object.keys(s).filter((k) => /^line_items\[\d+\]\[price_data\]\[unit_amount\]$/.test(k)).map((k) => Number(s[k]));
    const fee = (s) => Number(s['payment_intent_data[application_fee_amount]'] || 0);

    // 1. "$11 + shipping": two lines, 1100 and Lulu's 569; the co-op holds Lulu's 983 + card fee on 1669 (2.9% + 30 = 78)
    const b1 = book('11 — A Collaborative Memoir', 11);
    const r1 = await checkout.startCheckout(buyer, b1, {}, BASE);
    assert.deepEqual(lines(sessions.at(-1)), [1100, 569], 'price line + Lulu shipping line');
    assert.equal(fee(sessions.at(-1)), 983 + Math.round(1669 * 0.029 + 30), "the co-op keeps exactly Lulu's bill plus the card fee");
    const o1 = checkout.order(r1.order.id || r1.order);
    assert.equal(o1.shipping_cents, 569); assert.equal(o1.printer_cost_cents, 983);

    // 2. shipping included: one line, the co-op still holds Lulu's bill (shipping comes out of the price)
    const b2 = book('A book with shipping included', 20, { shipping: { mode: 'included' } });
    await checkout.startCheckout(buyer, b2, {}, BASE);
    assert.deepEqual(lines(sessions.at(-1)), [2000], 'no shipping line');
    assert.equal(fee(sessions.at(-1)), 983 + Math.round(2000 * 0.029 + 30));

    // 3. a price that can't cover Lulu when shipping is included: refused before any session
    const n = sessions.length; const b3 = book('Too cheap a book', 9, { shipping: { mode: 'included' } });
    await assert.rejects(checkout.startCheckout(buyer, b3, {}, BASE), (e) => e.status === 409 && /doesn't cover printing/.test(e.message));
    // 4. a Lulu book with no page count can't be sold yet
    const id4 = mk('A book with no page count', 15); fulfillment.link(maker, id4, { provider: 'lulu', product_id: id4, sku: SKU, cover_url: '/files/c', interior_url: '/files/i' });
    await assert.rejects(checkout.startCheckout(buyer, id4, {}, BASE), (e) => e.status === 409 && /page count/.test(e.message));
    assert.equal(sessions.length, n, 'no Stripe session for either refusal');

    // 5. a maker who posts it themselves, flat $4 shipping: two lines; nothing held for a printer
    const s5 = mk('A zine I post myself', 6, { physical: true, shipping: { mode: 'checkout', usd: 4 } });
    await checkout.startCheckout(buyer, s5, {}, BASE);
    assert.deepEqual(lines(sessions.at(-1)), [600, 400]); assert.equal(fee(sessions.at(-1)), 0, 'fee percent is 0 here: nothing held');

    // 6. unchanged: no shipping setting, no printer: one line, as before
    const s6 = mk('A digital essay', 5, { physical: false });
    await checkout.startCheckout(buyer, s6, {}, BASE);
    assert.deepEqual(lines(sessions.at(-1)), [500]); assert.equal(fee(sessions.at(-1)), 0);

    // 7. the price reads "+ shipping" where it's charged at checkout
    const mp = await import('../lib/marketpage.mjs');
    const card = (id) => (mp.listingCard(market.get(id)).match(/<p class="mk-price">([^<]*)<\/p>/) || [])[1] || '';
    assert.match(card(b1), /\$11(\.00)? \+ shipping/); assert.doesNotMatch(card(b2), /shipping/);
    assert.match(card(s5), /\+ \$4\.00 shipping/); assert.doesNotMatch(card(s6), /shipping/);

    // 7b. 'checkout' chosen but no amount and no printer (a digital item, the form's default): no shipping promised
    const d7 = mk('A digital album', 7, { shipping: { mode: 'checkout' } });
    assert.doesNotMatch(card(d7), /shipping/, 'never promise shipping that checkout will not charge');

    // 8. bad shipping input is refused by name
    assert.throws(() => market.create(maker, { title: 'Bad shipping', text: 'x', category: 'writing', type: 'product', price: { mode: 'fixed', amount: 5 }, license: 'all-rights', rights: true, shipping: { mode: 'free' } }), /shipping\.mode/);
    assert.throws(() => fulfillment.link(maker, s6, { provider: 'lulu', product_id: 'x', sku: SKU, pages: 10 }), /pages/);
  } finally { globalThis.fetch = oldFetch; fs.rmSync(D, { recursive: true, force: true }); }
});
