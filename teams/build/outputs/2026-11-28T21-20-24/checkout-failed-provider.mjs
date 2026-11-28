// checkout-failed-provider.mjs — what a failed print record says about its printer. Round 84, Claude.
// Round 80 found `provider: 'printful'` hard-coded in checkout.sendToPrinter's failed record (checkout.mjs:291) and called
// it a bug for Printify and Lulu. Reading the gate on checkout.mjs:274 (`!o.merch` -> return null) shows no linked
// Printify/Lulu order ever reaches that catch today: every order sendToPrinter handles is a merch-set order, always
// Printful (fulfillment.plan: `if (order?.merch) return { provider: 'printful' ...}`). So the record is true now.
// This test pins that: (1) a Printful refusal on a merch order records provider 'printful', state 'failed';
// (2) a paid order linked to Printify, and one linked to Lulu, are NOT sent: no record, no request to either host,
// resendUnsent leaves them alone. The day someone widens the gate (auto-send of linked orders, waiting on Geoffrey),
// (2) goes red on purpose and (3), the todo, says what the failed record must then name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');

test('a failed print record: the only printer sendToPrinter can reach today is Printful', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'merch-resend-'));
  const oldFetch = globalThis.fetch;
  Object.assign(process.env, { COMMONS_DATA: D, COMMONS_PAYMENTS: 'stripe', STRIPE_SECRET_KEY: 'sk_test_resend', STRIPE_WEBHOOK_SECRET: 'whsec_resend',
    PRINTFUL_TOKEN: 'pf-test', PRINTFUL_STORE_ID: '42', PRINTFUL_API_URL: 'https://printful.test', COMMONS_PUBLIC_URL: 'https://cohabi.test',
    PRINTIFY_TOKEN: 'py-test', PRINTIFY_SHOP_ID: '9', PRINTIFY_API_URL: 'https://printify.test', LULU_CLIENT_KEY: 'k', LULU_CLIENT_SECRET: 's', LULU_API_URL: 'https://lulu.test', PRINTFUL_PRODUCTS: JSON.stringify([{ key: 'tee', id: 71 }]), COMMONS_FEE_PERCENT: '0' });
  delete process.env.STRIPE_PUBLISHABLE_KEY; delete process.env.COMMONS_LIVE_PAYMENTS_APPROVED;
  const seen = { posts: [], hosts: [] }; let printfulSays = 200;
  const ok = (j, status = 200) => ({ ok: status < 300, status, json: async () => j });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url); const p = u.pathname; seen.hosts.push(u.host);
    if (u.host === 'api.stripe.com') {
      if (p === '/v1/accounts' && init.method === 'POST') return ok({ id: 'acct_resend' });
      if (p === '/v1/account_links') return ok({ url: 'https://connect.stripe.test/onboard' });
      if (p === '/v1/accounts/acct_resend') return ok({ id: 'acct_resend', charges_enabled: true, payouts_enabled: true, details_submitted: true });
      if (p === '/v1/checkout/sessions') return ok({ id: 'cs_resend', url: 'https://checkout.stripe.test/pay' });
    }
    if (u.host === 'printful.test') {
      if (p === '/products/71') return ok({ result: { product: { id: 71, title: 'Unisex Staple T-Shirt | Bella + Canvas 3001', currency: 'USD', is_discontinued: false }, variants: [
        { id: 4012, name: 'Black / M', color: 'Black', color_code: '#0b0b0b', size: 'M', price: '11.50' }] } });
      if (p === '/mockup-generator/printfiles/71') return ok({ result: { available_placements: { front: 'Front print' }, printfiles: [{ printfile_id: 1, width: 1800, height: 2400, dpi: 150 }], variant_printfiles: [{ variant_id: 4012, placements: { front: 1 } }] } });
      if (p === '/orders' && init.method === 'POST') { seen.posts.push(JSON.parse(init.body)); return printfulSays === 200 ? ok({ result: { id: 7000 + seen.posts.length, status: 'draft' } }) : ok({ error: { message: 'nope' } }, printfulSays); }
    }
    return ok({ error: { message: `unexpected request ${url}` } }, 404);
  };
  try {
    const store = await import('../lib/store.mjs'); store.init(D);
    const images = await import('../lib/images.mjs'); images.init?.(D);
    const market = await import('../lib/market.mjs'); market.init?.(D);
    const stripe = await import('../lib/stripe.mjs');
    const printful = await import('../lib/printful.mjs');
    const checkout = await import('../lib/checkout.mjs'); checkout.init(D);
    const fulfillment = await import('../lib/fulfillment.mjs'); fulfillment.init?.(D);
    const add = (m) => { store.addMember({ created: new Date().toISOString(), ...m }); return store.getMember(m.id); };
    const maker = add({ id: 'h_resend_maker', kind: 'human', name: 'Painter Two' });
    const buyer = add({ id: 'h_resend_buyer', kind: 'human', name: 'Tee Buyer Two' });
    const art = images.upload(maker, { data: PNG.toString('base64'), alt: 'a spiral moon', credit: 'Painter Two' });
    const l = market.create(maker, { title: 'Spiral Moon', text: 'A painting.', category: 'art', type: 'product', price: { mode: 'quote' }, license: 'all-rights', rights: true, images: [art.id] });
    const id = l.id || l.listing?.id;
    const dir = path.join(D, 'merch'); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'sets.json'), JSON.stringify({ [id]: { listing: id, by: maker.id, art: art.id, items: { tee: {
      title: 'Unisex Staple T-Shirt | Bella + Canvas 3001', status: 'approved', colors: ['Black'], sizes: [], price: 30,
      pos: { scale: 0.6, x: 0.5, y: 0.3, rot: 0 }, photos: {}, queue: [], tasks: {}, errors: {} } } } }));
    const merchsets = await import('../lib/merchsets.mjs'); merchsets.init(D);
    assert.equal((await printful.products()).length, 1, 'the stand-in catalogue loaded');
    await checkout.startPayoutAccount(maker, { base: 'https://cohabi.test' });
    assert.equal((await checkout.refreshAccount(maker)).status, 'verified');

    const BASE = { base: 'https://cohabi.test' };
    const deliver = (orderId, n) => {
      const event = { id: `evt_${n}`, type: 'checkout.session.completed', data: { object: { id: `cs_${n}`, payment_status: 'paid', payment_intent: `pi_${n}`, metadata: { cohabi_order: orderId },
        shipping_details: { name: 'Tee Buyer Two', address: { line1: '1 Main St', city: 'Sierra Vista', state: 'AZ', postal_code: '85635', country: 'US' } } } } };
      const raw = Buffer.from(JSON.stringify(event)); const ts = Math.floor(Date.now() / 1000);
      const v1 = crypto.createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET).update(`${ts}.${raw.toString('utf8')}`).digest('hex');
      assert.equal(checkout.handleEvent(stripe.verifyWebhook(raw, `t=${ts},v1=${v1}`)).status, 'paid');
    };
    const tee = async () => (await checkout.startCheckout(buyer, id, { merch: { product: 'tee', color: 'Black', size: 'M' } }, BASE)).order;

    // (1) merch order, Printful refuses: the failed record names Printful.
    const B = await tee(); deliver(B, 'b');
    printfulSays = 400;
    const rb = await checkout.sendToPrinter(B, BASE);
    printfulSays = 200;
    assert.equal(rb.state, 'failed'); assert.equal(rb.provider, 'printful');
    assert.equal(checkout.order(B).fulfillment.provider, 'printful');

    // (2) a paid order linked to Printify, one linked to Lulu.
    const linked = async (title, link, n) => {
      const li = market.create(maker, { title, text: 'A thing I made.', category: 'art', type: 'product', price: { mode: 'fixed', amount: 25 }, license: 'all-rights', rights: true, made_by: 'human', physical: true });
      const lid = li.id || li.listing?.id; fulfillment.link(maker, lid, link);
      const o = (await checkout.startCheckout(buyer, lid, {}, BASE)).order; deliver(o, n);
      assert.equal(checkout.order(o).status, 'paid');
      return o;
    };
    const P = await linked('Printify tee', { provider: 'printify', product_id: 'py-1', variant_ids: ['77'] }, 'p');
    const U = await linked('Lulu book', { provider: 'lulu', product_id: 'lu-1', sku: '0600X0900BWSTDPB060UW444MXX' }, 'u');
    assert.equal(fulfillment.plan(checkout.order(P)).provider, 'printify', 'control: the plan itself names Printify');
    assert.equal(fulfillment.plan(checkout.order(U)).provider, 'lulu', 'control: the plan itself names Lulu');
    seen.hosts.length = 0; const posts0 = seen.posts.length;
    assert.equal(await checkout.sendToPrinter(P, BASE), null, 'a Printify-linked order is not sent by sendToPrinter');
    assert.equal(await checkout.sendToPrinter(U, BASE), null, 'a Lulu-linked order is not sent by sendToPrinter');
    assert.equal(checkout.order(P).fulfillment, undefined); assert.equal(checkout.order(U).fulfillment, undefined);
    const rs = await checkout.resendUnsent(BASE);
    assert.ok(!rs.sent.includes(P) && !rs.sent.includes(U) && !rs.failed.includes(P) && !rs.failed.includes(U), 'resendUnsent leaves linked orders alone');
    assert.equal(checkout.order(P).fulfillment, undefined); assert.equal(checkout.order(U).fulfillment, undefined);
    assert.deepEqual(seen.hosts.filter((h) => /printify|lulu/.test(h)), [], 'no request reached Printify or Lulu');
    assert.equal(seen.posts.length, posts0, 'no Printful post for them either');
  } finally {
    globalThis.fetch = oldFetch;
    fs.rmSync(D, { recursive: true, force: true });
  }
});

// (3) Waits on Geoffrey's call to auto-send linked orders. When the gate widens, a rejected Printify/Lulu send must
// leave { provider: 'printify' | 'lulu', state: 'failed' } (use fulfillment.plan(o).provider in the catch), not 'printful'.
test.todo('after the gate widens: a rejected Printify send and a rejected Lulu send record their own provider');
