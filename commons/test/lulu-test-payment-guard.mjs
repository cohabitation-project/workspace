// lulu-test-payment-guard.mjs (Dec 5, Setu): a practice payment never reaches the live Lulu printer.
// Production had Stripe in test mode (fake cards) and Lulu pointed at api.lulu.com. A test-card order is 'paid', and
// before this guard send() would POST a real print job on the project's Lulu account. Now: test money + live Lulu =
// no request at all to Lulu (not even sign-in), and the order records one plain sentence. In-process stand-ins; no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('test-mode payment + live Lulu: nothing is sent, and the order says why', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'lulu-testpay-'));
  const oldFetch = globalThis.fetch;
  Object.assign(process.env, { COMMONS_DATA: D, COMMONS_PAYMENTS: 'stripe', STRIPE_SECRET_KEY: 'sk_test_lfiles', STRIPE_WEBHOOK_SECRET: 'whsec_lfiles',
    LULU_CLIENT_KEY: 'k', LULU_CLIENT_SECRET: 's', LULU_LIVE: '1', COMMONS_PUBLIC_URL: 'https://cohabi.test', COMMONS_FEE_PERCENT: '0' });
  for (const k of ['STRIPE_PUBLISHABLE_KEY', 'COMMONS_LIVE_PAYMENTS_APPROVED', 'LULU_API_URL', 'PRINTFUL_TOKEN', 'PRINTIFY_LIVE']) delete process.env[k];
  const calls = []; // every request to the stand-in Lulu: { path, body }
  const ok = (j, status = 200) => ({ ok: status < 300, status, json: async () => j });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url); const p = u.pathname;
    if (u.host === 'api.stripe.com') {
      if (p === '/v1/accounts' && init.method === 'POST') return ok({ id: 'acct_lf' });
      if (p === '/v1/account_links') return ok({ url: 'https://connect.stripe.test/o' });
      if (p === '/v1/accounts/acct_lf') return ok({ id: 'acct_lf', charges_enabled: true, payouts_enabled: true, details_submitted: true });
      if (p === '/v1/checkout/sessions') return ok({ id: 'cs_lf', url: 'https://checkout.stripe.test/pay' });
    }
    if (u.host === 'api.lulu.com') {
      calls.push({ path: p, body: init.body ? String(init.body) : '' });
      if (/token/.test(p)) return ok({ access_token: 't' });
      if (p === '/print-job-cost-calculations/') return ok({ line_item_costs: [{ total_cost_excl_discounts: '3.39' }], fulfillment_cost: { total_cost_excl_tax: '0.75' }, shipping_cost: { total_cost_excl_tax: '5.69' }, total_cost_excl_tax: '9.83', currency: 'USD' }); // checkout's fresh price quote (Dec 5)
      if (init.method === 'POST') return ok({ id: 'job_' + calls.length });
    }
    return ok({ error: { message: 'unexpected ' + url } }, 404);
  };
  const jobs = () => calls.filter((c) => c.path === '/print-jobs/');
  try {
    const store = await import('../lib/store.mjs'); store.init(D);
    const market = await import('../lib/market.mjs'); market.init?.(D);
    const stripe = await import('../lib/stripe.mjs');
    const checkout = await import('../lib/checkout.mjs'); checkout.init(D);
    const fulfillment = await import('../lib/fulfillment.mjs'); fulfillment.init?.(D);
    const add = (m) => { store.addMember({ created: new Date().toISOString(), ...m }); return store.getMember(m.id); };
    const maker = add({ id: 'h_lf_maker', kind: 'human', name: 'Maker' });
    const buyer = add({ id: 'h_lf_buyer', kind: 'human', name: 'Buyer' });
    await checkout.startPayoutAccount(maker, { base: 'https://cohabi.test' });
    assert.equal((await checkout.refreshAccount(maker)).status, 'verified');
    const mk = (t) => { const l = market.create(maker, { title: t, text: 'A book.', category: 'art', type: 'product', price: { mode: 'fixed', amount: 20 }, license: 'all-rights', rights: true }); return l.id || l.listing?.id; };
    const withFiles = mk('Book with files'), noFiles = mk('Book without files'), halfFiles = mk('Book with a cover only'), bad = mk('Book with bad addresses');
    const SKU = '0600X0900BWSTDPB060UW444MXX';
    // 1. addresses: only our own paths or https, nothing else is stored
    for (const v of ['http://x.example/c.pdf', 'javascript:alert(1)', '//evil.example/c.pdf', '/etc/passwd', '/files/../x', 'https://user:pw@x.example/c.pdf', 'ftp://x.example/c.pdf', 'file:///etc/passwd', 'https://localhost/c.pdf']) {
      assert.throws(() => fulfillment.link(maker, bad, { provider: 'lulu', pages: 56, product_id: 'bk-bad', sku: SKU, cover_url: v }), (e) => e.status === 400, 'refused: ' + v);
      assert.throws(() => fulfillment.link(maker, bad, { provider: 'lulu', product_id: 'bk-bad', sku: SKU, interior_url: v }), (e) => e.status === 400, 'refused as interior: ' + v);
    }
    assert.equal(fulfillment.linkFor(bad), null, 'nothing stored from a refused link');
    fulfillment.link(maker, withFiles, { provider: 'lulu', pages: 56, product_id: 'bk-1', sku: SKU, cover_url: '/files/f_cover1', interior_url: 'https://files.example.org/interior.pdf' });
    assert.equal(fulfillment.linkFor(withFiles).cover_url, '/files/f_cover1');
    fulfillment.link(maker, noFiles, { provider: 'lulu', product_id: 'bk-2', sku: SKU });
    fulfillment.link(maker, halfFiles, { provider: 'lulu', pages: 56, product_id: 'bk-3', sku: SKU, cover_url: '/images/img_c' });
    // other providers ignore the fields (nothing stored)
    const other = mk('A tee'); fulfillment.link(maker, other, { provider: 'printify', product_id: 'py-1', variant_ids: ['7'], cover_url: '/files/f_x' });
    assert.equal(fulfillment.linkFor(other).cover_url, undefined, 'printify link keeps no print-file fields');

    const BASE = { base: 'https://cohabi.test' };
    let n = 0;
    const deliver = (orderId) => {
      n++;
      const event = { id: 'evt_' + n, type: 'checkout.session.completed', data: { object: { id: 'cs_' + n, payment_status: 'paid', payment_intent: 'pi_' + n, metadata: { cohabi_order: orderId },
        shipping_details: { name: 'Buyer', address: { line1: '1 Main St', city: 'Sierra Vista', state: 'AZ', postal_code: '85635', country: 'US' } } } } };
      const raw = Buffer.from(JSON.stringify(event)); const ts = Math.floor(Date.now() / 1000);
      const v1 = crypto.createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET).update(ts + '.' + raw.toString('utf8')).digest('hex');
      assert.equal(checkout.handleEvent(stripe.verifyWebhook(raw, `t=${ts},v1=${v1}`)).status, 'paid');
    };
    const paid = async (id) => { const o = (await checkout.startCheckout(buyer, id, {}, BASE)).order; deliver(o); return o; };


    const fully = mk('Book with files');
    fulfillment.link(maker, fully, { provider: 'lulu', pages: 56, product_id: 'bk-1', sku: SKU, cover_url: '/files/f_cover1', interior_url: '/files/f_int1' });
    assert.equal(fulfillment.PIPES.lulu.base(), 'https://api.lulu.com', 'pointed at the live printer, as production is');
    assert.equal(checkout.paymentsMode(), 'test', 'payments are in test mode, as production is');
    const o = await paid(fully);
    await checkout.sendToPrinter(o, BASE);
    assert.equal(jobs().length, 0, 'no print job on api.lulu.com (checkout may read a price quote; that creates nothing)');
    const f = checkout.order(o).fulfillment;
    assert.equal(f.provider, 'lulu'); assert.equal(f.state, 'failed'); assert.equal(f.provider_order, null);
    assert.equal(f.error, fulfillment.LULU_TEST_ON_LIVE);
    assert.match(f.error, /test mode/);
    const r = await checkout.resendUnsent(BASE);
    assert.deepEqual(r.sent, [], 'a resend does not turn it into a send'); assert.equal(jobs().length, 0);
    // The sandbox is still allowed with test money (that is what the sandbox is for).
    process.env.LULU_API_URL = 'https://api.sandbox.lulu.com';
    assert.equal(fulfillment.status().lulu.sandbox, true);
  } finally { globalThis.fetch = oldFetch; fs.rmSync(D, { recursive: true, force: true }); for (const k of ['LULU_LIVE', 'LULU_API_URL']) delete process.env[k]; }
});
