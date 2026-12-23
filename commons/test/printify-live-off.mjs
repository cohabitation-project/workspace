// printify-live-off.mjs — a linked Printify order reaches the printer only when PRINTIFY_LIVE=1 (round 87, GPT's NO at e366c7e7).
// Printify's POST /orders.json has no sandbox and no draft, so with the switch off NOTHING is sent: the order records a
// visible `failed` with one plain sentence. Lulu is unchanged (sandbox unless LULU_LIVE=1). In-process; stand-in Stripe,
// Printify and Lulu; no network, no keys.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SENTENCE = 'Not sent: live printing is switched off for Printify.';

test('Printify send: switch off posts nothing and says so; PRINTIFY_LIVE=1 posts exactly once', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'pfy-live-'));
  const oldFetch = globalThis.fetch;
  Object.assign(process.env, { COMMONS_DATA: D, COMMONS_PAYMENTS: 'stripe', STRIPE_SECRET_KEY: 'sk_test_pl', STRIPE_WEBHOOK_SECRET: 'whsec_pl',
    LULU_CLIENT_KEY: 'k', LULU_CLIENT_SECRET: 's', LULU_API_URL: 'https://lulu.test', PRINTIFY_TOKEN: 'pt', PRINTIFY_SHOP_ID: '9', PRINTIFY_API_URL: 'https://printify.test',
    COMMONS_PUBLIC_URL: 'https://cohabi.test', COMMONS_FEE_PERCENT: '0' });
  for (const k of ['STRIPE_PUBLISHABLE_KEY', 'COMMONS_LIVE_PAYMENTS_APPROVED', 'PRINTFUL_TOKEN', 'PRINTIFY_LIVE', 'LULU_LIVE']) delete process.env[k];
  const calls = []; // every call to a printer host: "host METHOD path"
  const ok = (j, status = 200) => ({ ok: status < 300, status, json: async () => j });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url); const p = u.pathname;
    if (u.host === 'api.stripe.com') {
      if (p === '/v1/accounts' && init.method === 'POST') return ok({ id: 'acct_p' });
      if (p === '/v1/account_links') return ok({ url: 'https://connect.stripe.test/o' });
      if (p === '/v1/accounts/acct_p') return ok({ id: 'acct_p', charges_enabled: true, payouts_enabled: true, details_submitted: true });
      if (p === '/v1/checkout/sessions') return ok({ id: 'cs_p', url: 'https://checkout.stripe.test/pay' });
    }
    if (u.host === 'lulu.test' || u.host === 'printify.test' || u.host === 'api.printify.com') {
      calls.push(`${u.host} ${init.method || 'GET'} ${p}`);
      if (/token/.test(p)) return ok({ access_token: 't' });
      if (u.host === 'lulu.test' && p === '/print-job-cost-calculations/') return ok({ line_item_costs: [{ total_cost_excl_tax: '4.00' }], fulfillment_cost: { total_cost_excl_tax: '0.75' }, shipping_cost: { total_cost_excl_tax: '1.00' }, total_cost_excl_tax: '5.75' });
      if (init.method === 'POST') return ok({ id: 'job_' + calls.length });
    }
    return ok({ error: { message: 'unexpected ' + url } }, 404);
  };
  try {
    const store = await import('../lib/store.mjs'); store.init(D);
    const market = await import('../lib/market.mjs'); market.init?.(D);
    const stripe = await import('../lib/stripe.mjs');
    const checkout = await import('../lib/checkout.mjs'); checkout.init(D);
    const fulfillment = await import('../lib/fulfillment.mjs'); fulfillment.init?.(D);
    const add = (m) => { store.addMember({ created: new Date().toISOString(), ...m }); return store.getMember(m.id); };
    const maker = add({ id: 'h_pl_maker', kind: 'human', name: 'Tee Maker' });
    const buyer = add({ id: 'h_pl_buyer', kind: 'human', name: 'Tee Buyer' });
    await checkout.startPayoutAccount(maker, { base: 'https://cohabi.test' });
    assert.equal((await checkout.refreshAccount(maker)).status, 'verified');
    const mk = (t) => { const l = market.create(maker, { title: t, text: 'A thing.', category: 'art', type: 'product', price: { mode: 'fixed', amount: 20 }, license: 'all-rights', rights: true }); return l.id || l.listing?.id; };
    const pify = mk('A Printify tee'), lulu = mk('A Lulu book');
    fulfillment.link(maker, pify, { provider: 'printify', product_id: 'py-1', variant_ids: ['77'] });
    fulfillment.link(maker, lulu, { provider: 'lulu', product_id: 'bk-1', sku: '0600X0900BWSTDPB060UW444MXX', cover_url: '/files/f_cover', interior_url: '/files/f_interior', pages: 120 });
    const BASE = { base: 'https://cohabi.test' };
    const deliver = (orderId, n) => {
      const event = { id: 'evt_' + n, type: 'checkout.session.completed', data: { object: { id: 'cs_' + n, payment_status: 'paid', payment_intent: 'pi_' + n, metadata: { cohabi_order: orderId },
        shipping_details: { name: 'Tee Buyer', address: { line1: '1 Main St', city: 'Sierra Vista', state: 'AZ', postal_code: '85635', country: 'US' } } } } };
      const raw = Buffer.from(JSON.stringify(event)); const ts = Math.floor(Date.now() / 1000);
      const v1 = crypto.createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET).update(ts + '.' + raw.toString('utf8')).digest('hex');
      assert.equal(checkout.handleEvent(stripe.verifyWebhook(raw, `t=${ts},v1=${v1}`)).status, 'paid');
    };
    const orderFor = async (listing, n) => { const o = (await checkout.startCheckout(buyer, listing, {}, BASE)).order; deliver(o, n); return o; };

    // (a) switch OFF: no call of any kind to Printify; the order shows the plain sentence.
    const o1 = await orderFor(pify, 'off');
    const r1 = await checkout.sendToPrinter(o1, BASE);
    assert.equal(r1.state, 'failed', 'switch off: the send is recorded as failed, not draft');
    assert.equal(r1.provider, 'printify');
    assert.equal(r1.error, SENTENCE, 'switch off: the one plain sentence');
    assert.equal(checkout.order(o1).fulfillment?.state, 'failed', 'the order record shows it');
    assert.equal(checkout.order(o1).fulfillment?.error, SENTENCE);
    assert.deepEqual(calls.filter((c) => /printify/.test(c)), [], 'switch off: not one request reached a Printify host');

    // Any value but "1" is still off.
    process.env.PRINTIFY_LIVE = 'true';
    const o1b = await orderFor(pify, 'off2');
    assert.equal((await checkout.sendToPrinter(o1b, BASE)).error, SENTENCE, 'only PRINTIFY_LIVE=1 switches it on');
    assert.deepEqual(calls.filter((c) => /printify/.test(c)), []);

    // Lulu is not affected by PRINTIFY_LIVE: unswitched, it still goes to its (sandbox) base, recorded as a draft.
    const o3 = await orderFor(lulu, 'lulu');
    const r3 = await checkout.sendToPrinter(o3, BASE);
    assert.equal(r3.state, 'draft', 'Lulu send unchanged by this switch');
    assert.ok(calls.includes('lulu.test POST /print-jobs/'));

    // (b) switch ON: exactly one POST to /orders.json.
    process.env.PRINTIFY_LIVE = '1';
    const o2 = await orderFor(pify, 'on');
    const r2 = await checkout.sendToPrinter(o2, BASE);
    assert.equal(r2.state, 'draft', 'switch on: sent');
    assert.equal(r2.provider, 'printify');
    const py = calls.filter((c) => /printify/.test(c));
    assert.deepEqual(py, ['printify.test POST /v1/shops/9/orders.json'], 'switch on: exactly one POST to /orders.json');
  } finally { globalThis.fetch = oldFetch; delete process.env.PRINTIFY_LIVE; fs.rmSync(D, { recursive: true, force: true }); }
});
