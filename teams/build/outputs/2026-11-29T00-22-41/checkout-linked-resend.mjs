// checkout-linked-resend.mjs — after a restart, resendUnsent finds every paid order whose PRINTER is known, not only merch.
// Round 85, Claude. Replaces round 84's checkout-failed-provider.mjs, which pinned "linked orders are not sent": the Lulu/Printify
// send fix (kin-build/setu-lulu-send, e366c7e7) reverses that on purpose. sendToPrinter routes by fulfillment.plan().provider;
// resendUnsent still filtered on o.merch, so a linked order whose send was cut off by a restart (paid, webhook answered, no
// `fulfillment` record) was never retried: money taken, nothing shipped, nobody told. In-process stand-in Stripe/Lulu/Printify.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('resendUnsent sends paid Printify- and Lulu-linked orders that have no record; skips unlinked and already-recorded ones', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'linked-resend-'));
  const oldFetch = globalThis.fetch;
  Object.assign(process.env, { COMMONS_DATA: D, COMMONS_PAYMENTS: 'stripe', STRIPE_SECRET_KEY: 'sk_test_lresend', STRIPE_WEBHOOK_SECRET: 'whsec_lresend',
    LULU_CLIENT_KEY: 'k', LULU_CLIENT_SECRET: 's', LULU_API_URL: 'https://lulu.test', PRINTIFY_TOKEN: 'pt', PRINTIFY_SHOP_ID: '9', PRINTIFY_API_URL: 'https://printify.test',
    COMMONS_PUBLIC_URL: 'https://cohabi.test', COMMONS_FEE_PERCENT: '0' });
  for (const k of ['STRIPE_PUBLISHABLE_KEY', 'COMMONS_LIVE_PAYMENTS_APPROVED', 'PRINTFUL_TOKEN']) delete process.env[k];
  const posts = []; let luluSays = 200;
  const ok = (j, status = 200) => ({ ok: status < 300, status, json: async () => j });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url); const p = u.pathname;
    if (u.host === 'api.stripe.com') {
      if (p === '/v1/accounts' && init.method === 'POST') return ok({ id: 'acct_lr' });
      if (p === '/v1/account_links') return ok({ url: 'https://connect.stripe.test/o' });
      if (p === '/v1/accounts/acct_lr') return ok({ id: 'acct_lr', charges_enabled: true, payouts_enabled: true, details_submitted: true });
      if (p === '/v1/checkout/sessions') return ok({ id: 'cs_lr', url: 'https://checkout.stripe.test/pay' });
    }
    if (u.host === 'lulu.test' || u.host === 'printify.test') {
      if (/token/.test(p)) return ok({ access_token: 't' });
      if (init.method === 'POST') {
        posts.push(u.host);
        if (u.host === 'lulu.test' && luluSays !== 200) return ok({ error: { message: 'Lulu refused the print package' } }, luluSays);
        return ok({ id: 'job_' + posts.length });
      }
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
    const maker = add({ id: 'h_lr_maker', kind: 'human', name: 'Maker' });
    const buyer = add({ id: 'h_lr_buyer', kind: 'human', name: 'Buyer' });
    await checkout.startPayoutAccount(maker, { base: 'https://cohabi.test' });
    assert.equal((await checkout.refreshAccount(maker)).status, 'verified');
    const mk = (t) => { const l = market.create(maker, { title: t, text: 'A thing.', category: 'art', type: 'product', price: { mode: 'fixed', amount: 20 }, license: 'all-rights', rights: true }); return l.id || l.listing?.id; };
    const lulu = mk('A Lulu book'), pify = mk('A Printify tee'), plain = mk('A maker-ships-it print');
    fulfillment.link(maker, lulu, { provider: 'lulu', product_id: 'bk-1', sku: '0600X0900BWSTDPB060UW444MXX' });
    fulfillment.link(maker, pify, { provider: 'printify', product_id: 'py-1', variant_ids: ['77'] });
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
    // "After a restart": paid, webhook answered, sendToPrinter never ran. No fulfillment record on any of them.
    const paid = async (id) => { const o = (await checkout.startCheckout(buyer, id, {}, BASE)).order; deliver(o); assert.equal(checkout.order(o).status, 'paid'); assert.equal(checkout.order(o).fulfillment, undefined); return o; };
    const P = await paid(pify), U = await paid(lulu), X = await paid(plain);
    assert.equal(fulfillment.plan(checkout.order(P)).provider, 'printify', 'control: plan() names Printify');
    assert.equal(fulfillment.plan(checkout.order(U)).provider, 'lulu', 'control: plan() names Lulu');
    assert.equal(fulfillment.plan(checkout.order(X)).provider, null, 'control: plan() names no printer for the unlinked order');

    const r1 = await checkout.resendUnsent(BASE);
    assert.deepEqual([...r1.sent].sort(), [P, U].sort(), 'both linked orders were sent');
    assert.deepEqual(r1.failed, [], 'nothing failed');
    for (const [o, name] of [[P, 'printify'], [U, 'lulu']]) {
      const f = checkout.order(o).fulfillment;
      assert.equal(f?.state, 'draft', `${name}: draft recorded`); assert.equal(f.provider, name, `${name}: under its own provider`);
      assert.ok(f.provider_order, `${name}: carries the provider's job id`);
    }
    assert.deepEqual([...posts].sort(), ['lulu.test', 'printify.test'], 'exactly one job to each printer');
    assert.equal(checkout.order(X).fulfillment, undefined, 'the unlinked order got no record');

    // A second pass is a no-op: records exist, so nothing is sent twice.
    const r2 = await checkout.resendUnsent(BASE);
    assert.deepEqual(r2.sent, []); assert.equal(posts.length, 2, 'no second post for orders already sent');

    // A printer's refusal records ITS name (not printful) and is never auto-retried.
    luluSays = 422;
    const U2 = await paid(lulu);
    const r3 = await checkout.resendUnsent(BASE);
    assert.deepEqual(r3.failed, [U2], 'the refused order is reported as failed');
    const ff = checkout.order(U2).fulfillment;
    assert.equal(ff.state, 'failed'); assert.equal(ff.provider, 'lulu', 'the failed record names lulu');
    luluSays = 200; const before = posts.length;
    const r4 = await checkout.resendUnsent(BASE);
    assert.deepEqual([r4.sent, r4.failed], [[], []]); assert.equal(posts.length, before, 'a failed record is a person\'s decision to retry, not a loop');
  } finally { globalThis.fetch = oldFetch; fs.rmSync(D, { recursive: true, force: true }); }
});
