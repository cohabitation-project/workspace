// lulu-print-files.mjs (round 92, Claude) — a Lulu link carries the maker's print files, or the order says plainly it cannot print.
// Before: plan() sent only pod_package_id for Lulu, so Lulu had no file to print and refused every job with a 4xx. Now:
//  - link() keeps cover_url / interior_url only if they are this site's /files|/images path or an https address;
//  - plan() puts them in printable_normalization.cover.source_url / .interior.source_url (our paths made absolute);
//  - a Lulu link missing either file is never POSTed (no sign-in either): the order records provider lulu, state failed,
//    error "lulu link has no print files". In-process stand-in Stripe and Lulu; no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('lulu print files: sent when present, refused visibly when missing, bad addresses never stored', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'lulu-files-'));
  const oldFetch = globalThis.fetch;
  Object.assign(process.env, { COMMONS_DATA: D, COMMONS_PAYMENTS: 'stripe', STRIPE_SECRET_KEY: 'sk_test_lfiles', STRIPE_WEBHOOK_SECRET: 'whsec_lfiles',
    LULU_CLIENT_KEY: 'k', LULU_CLIENT_SECRET: 's', LULU_API_URL: 'https://lulu.test', COMMONS_PUBLIC_URL: 'https://cohabi.test', COMMONS_FEE_PERCENT: '0' });
  for (const k of ['STRIPE_PUBLISHABLE_KEY', 'COMMONS_LIVE_PAYMENTS_APPROVED', 'PRINTFUL_TOKEN', 'PRINTIFY_LIVE']) delete process.env[k];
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
    if (u.host === 'lulu.test') {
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
    fulfillment.link(maker, noFiles, { provider: 'lulu', pages: 56, product_id: 'bk-2', sku: SKU });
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

    // 2. with both files: exactly one POST, carrying both source_urls (ours made absolute, https kept)
    const A = await paid(withFiles); await checkout.sendToPrinter(A, BASE);
    assert.equal(jobs().length, 1, 'one print job POSTed');
    const pn = JSON.parse(jobs()[0].body).line_items[0].printable_normalization;
    assert.deepEqual(pn, { pod_package_id: SKU, cover: { source_url: 'https://cohabi.test/files/f_cover1' }, interior: { source_url: 'https://files.example.org/interior.pdf' } });
    assert.equal(checkout.order(A).fulfillment.state, 'draft'); assert.equal(checkout.order(A).fulfillment.provider, 'lulu');

    // 3. with no files, and with only a cover: nothing leaves (no job, no sign-in), the order says so plainly
    const B = await paid(noFiles), C = await paid(halfFiles);
    const before = calls.length; // after paying: checkout's read-only price quote talks to Lulu; sending must not
    await checkout.sendToPrinter(B, BASE); await checkout.sendToPrinter(C, BASE);
    assert.equal(calls.length, before, 'no request at all to Lulu for a link without both files');
    for (const id of [B, C]) {
      const f = checkout.order(id).fulfillment;
      assert.equal(f.provider, 'lulu'); assert.equal(f.state, 'failed'); assert.equal(f.error, 'lulu link has no print files'); assert.equal(f.provider_order, null);
    }
    // 4. a later resend does not turn the refusal into a send
    const r = await checkout.resendUnsent(BASE);
    assert.deepEqual(r.sent, [], 'nothing sent'); assert.equal(calls.length, before, 'still no request');
  } finally { globalThis.fetch = oldFetch; fs.rmSync(D, { recursive: true, force: true }); }
});
