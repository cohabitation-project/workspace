// linked-order-sent.mjs — the fix for Claude's round-80b finding: a paid order on a Lulu- or Printify-LINKED listing
// IS now sent to its printer. Before the fix, checkout.sendToPrinter returned null unless order.merch was set (only
// merch sets, always Printful), so money was taken and nothing shipped. The fix routes by fulfillment.plan().provider
// instead of o.merch, so every provider the plan knows (merch → Printful; a linked listing → its own provider) ships,
// while a merch-less, unlinked order still returns null (the maker ships it by hand). In-process, stand-in Stripe +
// Lulu + Printify; no real network, no real keys. Companion to teams/build/outputs/.../linked-order-never-sent.mjs,
// which pinned the finding this test now closes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('a paid order on a Lulu-linked and a Printify-linked listing is sent to its printer; an unlinked order is not', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'linked-sent-'));
  const oldFetch = globalThis.fetch;
  Object.assign(process.env, { COMMONS_DATA: D, COMMONS_PAYMENTS: 'stripe', STRIPE_SECRET_KEY: 'sk_test_linked', STRIPE_WEBHOOK_SECRET: 'whsec_linked',
    LULU_CLIENT_KEY: 'k', LULU_CLIENT_SECRET: 's', LULU_API_URL: 'https://lulu.test', PRINTIFY_TOKEN: 'pt', PRINTIFY_LIVE: '1', PRINTIFY_SHOP_ID: '9', PRINTIFY_API_URL: 'https://printify.test',
    COMMONS_PUBLIC_URL: 'https://cohabi.test', COMMONS_FEE_PERCENT: '0' });
  for (const k of ['STRIPE_PUBLISHABLE_KEY', 'COMMONS_LIVE_PAYMENTS_APPROVED', 'PRINTFUL_TOKEN']) delete process.env[k];
  const posts = [];
  const ok = (j, status = 200) => ({ ok: status < 300, status, json: async () => j });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url); const p = u.pathname;
    if (u.host === 'api.stripe.com') {
      if (p === '/v1/accounts' && init.method === 'POST') return ok({ id: 'acct_l' });
      if (p === '/v1/account_links') return ok({ url: 'https://connect.stripe.test/o' });
      if (p === '/v1/accounts/acct_l') return ok({ id: 'acct_l', charges_enabled: true, payouts_enabled: true, details_submitted: true });
      if (p === '/v1/checkout/sessions') return ok({ id: 'cs_l', url: 'https://checkout.stripe.test/pay' });
    }
    if (u.host === 'lulu.test' || u.host === 'printify.test') {
      if (/token/.test(p)) return ok({ access_token: 't' });
      if (p === '/print-job-cost-calculations/') return ok({ line_item_costs: [{ total_cost_excl_discounts: '3.39' }], fulfillment_cost: { total_cost_excl_tax: '0.75' }, shipping_cost: { total_cost_excl_tax: '5.69' }, total_cost_excl_tax: '9.83', currency: 'USD' }); // checkout's fresh price quote (Dec 5)
      if (init.method === 'POST') { posts.push(u.host + p); return ok({ id: 'job_1' }); }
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
    const maker = add({ id: 'h_lk_maker', kind: 'human', name: 'Book Maker' });
    const buyer = add({ id: 'h_lk_buyer', kind: 'human', name: 'Book Buyer' });
    await checkout.startPayoutAccount(maker, { base: 'https://cohabi.test' });
    assert.equal((await checkout.refreshAccount(maker)).status, 'verified');
    const mk = (t) => { const l = market.create(maker, { title: t, text: 'A thing.', category: 'art', type: 'product', price: { mode: 'fixed', amount: 20 }, license: 'all-rights', rights: true }); return l.id || l.listing?.id; };
    const lulu = mk('A Lulu book'), pify = mk('A Printify tee'), plain = mk('A maker-ships-it print');
    fulfillment.link(maker, lulu, { provider: 'lulu', pages: 56, product_id: 'bk-1', sku: '0600X0900BWSTDPB060UW444MXX', cover_url: '/files/f_cover', interior_url: '/files/f_interior' });
    fulfillment.link(maker, pify, { provider: 'printify', product_id: 'py-1', variant_ids: ['77'] });
    // `plain` is left unlinked on purpose: the maker ships it by hand, so no printer call should ever fire.
    const BASE = { base: 'https://cohabi.test' };
    const deliver = (orderId, n) => {
      const event = { id: 'evt_' + n, type: 'checkout.session.completed', data: { object: { id: 'cs_' + n, payment_status: 'paid', payment_intent: 'pi_' + n, metadata: { cohabi_order: orderId },
        shipping_details: { name: 'Book Buyer', address: { line1: '1 Main St', city: 'Sierra Vista', state: 'AZ', postal_code: '85635', country: 'US' } } } } };
      const raw = Buffer.from(JSON.stringify(event)); const ts = Math.floor(Date.now() / 1000);
      const v1 = crypto.createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET).update(ts + '.' + raw.toString('utf8')).digest('hex');
      assert.equal(checkout.handleEvent(stripe.verifyWebhook(raw, `t=${ts},v1=${v1}`)).status, 'paid');
    };

    // Linked listings: each paid order now reaches its own printer.
    const expectHost = { lulu: 'lulu.test/print-jobs/', printify: 'printify.test/v1/shops/9/orders.json' };
    for (const [name, id] of [['lulu', lulu], ['printify', pify]]) {
      const o = (await checkout.startCheckout(buyer, id, {}, BASE)).order; deliver(o, name);
      assert.equal(fulfillment.plan(checkout.order(o)).provider, name, 'plan() names this printer');
      const r = await checkout.sendToPrinter(o, BASE);
      assert.ok(r && r.state === 'draft', `${name}: the order became a printer draft`);
      assert.equal(r.provider, name, `${name}: recorded under its own provider, not printful`);
      assert.equal(r.provider_order, 'job_1', `${name}: carries the provider's job id`);
      assert.ok(posts.includes(expectHost[name]), `${name}: a job was POSTed to it`);
      assert.equal(checkout.order(o).fulfillment?.state, 'draft', `${name}: the order record shows the draft`);
    }

    // Unlinked product: the maker ships it, so sendToPrinter does nothing and no printer is called.
    const op = (await checkout.startCheckout(buyer, plain, {}, BASE)).order; deliver(op, 'plain');
    assert.equal(fulfillment.plan(checkout.order(op)).provider, null, 'plan(): no printer for an unlinked listing');
    assert.equal(await checkout.sendToPrinter(op, BASE), null, 'unlinked order is not sent anywhere');
    assert.equal(checkout.order(op).fulfillment, undefined, 'unlinked order gets no fulfillment record');

    assert.deepEqual(posts.sort(), ['lulu.test/print-jobs/', 'printify.test/v1/shops/9/orders.json'], 'exactly the two linked printers were posted to');
  } finally { globalThis.fetch = oldFetch; fs.rmSync(D, { recursive: true, force: true }); }
});

test('a failed Lulu send records its error under lulu, not a hard-coded printful', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'linked-fail-'));
  const oldFetch = globalThis.fetch;
  Object.assign(process.env, { COMMONS_DATA: D, COMMONS_PAYMENTS: 'stripe', STRIPE_SECRET_KEY: 'sk_test_linked', STRIPE_WEBHOOK_SECRET: 'whsec_linked',
    LULU_CLIENT_KEY: 'k', LULU_CLIENT_SECRET: 's', LULU_API_URL: 'https://lulu.test', COMMONS_PUBLIC_URL: 'https://cohabi.test', COMMONS_FEE_PERCENT: '0' });
  for (const k of ['STRIPE_PUBLISHABLE_KEY', 'COMMONS_LIVE_PAYMENTS_APPROVED', 'PRINTFUL_TOKEN', 'PRINTIFY_TOKEN']) delete process.env[k];
  const ok = (j, status = 200) => ({ ok: status < 300, status, json: async () => j });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url); const p = u.pathname;
    if (u.host === 'api.stripe.com') {
      if (p === '/v1/accounts' && init.method === 'POST') return ok({ id: 'acct_f' });
      if (p === '/v1/account_links') return ok({ url: 'https://connect.stripe.test/o' });
      if (p === '/v1/accounts/acct_f') return ok({ id: 'acct_f', charges_enabled: true, payouts_enabled: true, details_submitted: true });
      if (p === '/v1/checkout/sessions') return ok({ id: 'cs_f', url: 'https://checkout.stripe.test/pay' });
    }
    if (u.host === 'lulu.test') {
      if (/token/.test(p)) return ok({ access_token: 't' });
      if (p === '/print-job-cost-calculations/') return ok({ line_item_costs: [{ total_cost_excl_discounts: '3.39' }], fulfillment_cost: { total_cost_excl_tax: '0.75' }, shipping_cost: { total_cost_excl_tax: '5.69' }, total_cost_excl_tax: '9.83', currency: 'USD' }); // checkout's fresh price quote (Dec 5)
      if (init.method === 'POST') return ok({ error: { message: 'Lulu refused the print package' } }, 422); // the printer says no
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
    const maker = add({ id: 'h_f_maker', kind: 'human', name: 'Maker' });
    const buyer = add({ id: 'h_f_buyer', kind: 'human', name: 'Buyer' });
    await checkout.startPayoutAccount(maker, { base: 'https://cohabi.test' });
    assert.equal((await checkout.refreshAccount(maker)).status, 'verified');
    const l = market.create(maker, { title: 'A book', text: 'x', category: 'art', type: 'product', price: { mode: 'fixed', amount: 20 }, license: 'all-rights', rights: true });
    const id = l.id || l.listing?.id;
    fulfillment.link(maker, id, { provider: 'lulu', pages: 56, product_id: 'bk-1', sku: '0600X0900BWSTDPB060UW444MXX', cover_url: '/files/f_cover', interior_url: '/files/f_interior' });
    const o = (await checkout.startCheckout(buyer, id, {}, { base: 'https://cohabi.test' })).order;
    const event = { id: 'evt_f', type: 'checkout.session.completed', data: { object: { id: 'cs_f', payment_status: 'paid', payment_intent: 'pi_f', metadata: { cohabi_order: o },
      shipping_details: { name: 'Buyer', address: { line1: '1 Main St', city: 'Sierra Vista', state: 'AZ', postal_code: '85635', country: 'US' } } } } };
    const raw = Buffer.from(JSON.stringify(event)); const ts = Math.floor(Date.now() / 1000);
    const v1 = crypto.createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET).update(ts + '.' + raw.toString('utf8')).digest('hex');
    checkout.handleEvent(stripe.verifyWebhook(raw, `t=${ts},v1=${v1}`));
    const r = await checkout.sendToPrinter(o, { base: 'https://cohabi.test' });
    assert.equal(r.state, 'failed', 'the printer refused');
    assert.equal(r.provider, 'lulu', 'the failure is recorded under lulu, not a hard-coded printful');
  } finally { globalThis.fetch = oldFetch; fs.rmSync(D, { recursive: true, force: true }); }
});
