// fee-schedule.mjs (Dec 5). The co-op's cut by section and who pays the card fee are settings, so the council's vote on
// teams/income/FEE-SCHEDULE-PROPOSAL-2026-11-27.md becomes a setting change, not a code change. Unset, nothing changes:
// the old flat COMMONS_FEE_PERCENT (default 0) applies and the co-op still pays the card fee. In-process Stripe stand-in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';

test('per-section cut and card fee to the seller, both off until set', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'fees-'));
  const oldFetch = globalThis.fetch;
  Object.assign(process.env, { COMMONS_DATA: D, COMMONS_PAYMENTS: 'stripe', STRIPE_SECRET_KEY: 'sk_test_fee', STRIPE_WEBHOOK_SECRET: 'whsec_fee', COMMONS_PUBLIC_URL: 'https://cohabi.test' });
  for (const k of ['STRIPE_PUBLISHABLE_KEY', 'COMMONS_LIVE_PAYMENTS_APPROVED', 'COMMONS_FEE_PERCENT', 'COMMONS_FEE_SCHEDULE', 'COMMONS_CARD_FEE_TO_SELLER']) delete process.env[k];
  const sessions = [];
  const ok = (j, status = 200) => ({ ok: status < 300, status, json: async () => j });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url); const p = u.pathname;
    if (u.host === 'api.stripe.com') {
      if (p === '/v1/accounts' && init.method === 'POST') return ok({ id: 'acct_fee' });
      if (p === '/v1/account_links') return ok({ url: 'https://connect.stripe.test/o' });
      if (p === '/v1/accounts/acct_fee') return ok({ id: 'acct_fee', charges_enabled: true, payouts_enabled: true, details_submitted: true });
      if (p === '/v1/checkout/sessions') { sessions.push(Object.fromEntries(new URLSearchParams(String(init.body)))); return ok({ id: 'cs_' + sessions.length, url: 'https://checkout.stripe.test/pay' }); }
    }
    return ok({ error: { message: 'unexpected ' + url } }, 404);
  };
  try {
    const store = await import('../lib/store.mjs'); store.init(D);
    const market = await import('../lib/market.mjs'); market.init?.(D);
    const checkout = await import('../lib/checkout.mjs'); checkout.init(D);
    const add = (m) => { store.addMember({ created: new Date().toISOString(), ...m }); return store.getMember(m.id); };
    const maker = add({ id: 'h_fee_maker', kind: 'human', name: 'Maker' }), buyer = add({ id: 'h_fee_buyer', kind: 'human', name: 'Buyer' });
    await checkout.startPayoutAccount(maker, { base: 'https://cohabi.test' }); await checkout.refreshAccount(maker);
    const mk = (category, amount, extra = {}) => { const l = market.create(maker, { title: `A ${category} thing ${amount}`, text: 'x', category, type: 'product', price: { mode: 'fixed', amount }, license: 'all-rights', rights: true, ...extra }); return l.id || l.listing?.id; };
    const fee = async (id) => { await checkout.startCheckout(buyer, id, {}, { base: 'https://cohabi.test' }); return Number(sessions.at(-1)['payment_intent_data[application_fee_amount]'] || 0); };

    // 1. nothing set: as before, the co-op keeps nothing (and pays the card fee)
    assert.equal(await fee(mk('music', 20)), 0);
    // 2. the old flat setting still works when no schedule is set
    process.env.COMMONS_FEE_PERCENT = '7'; assert.equal(await fee(mk('music', 20)), 140); delete process.env.COMMONS_FEE_PERCENT;
    // 3. the crew's schedule (Dec 5, v0.6): 6% hosted/fulfilled, 5% software and services, 0 classifieds
    process.env.COMMONS_FEE_SCHEDULE = JSON.stringify({ default: 6, software: 5, services: 5, classifieds: 0 });
    assert.equal(await fee(mk('music', 20)), 120, '6% on music');
    assert.equal(await fee(mk('software', 20)), 100, '5% on software');
    assert.equal(await fee(mk('classifieds', 20)), 0, '0% on classifieds');
    // 4. card fee to the seller's share: 2.9% + 30¢ on $20 = 88¢, held with the cut
    process.env.COMMONS_CARD_FEE_TO_SELLER = '1';
    assert.equal(await fee(mk('music', 20)), 120 + 88, 'cut + card fee');
    assert.equal(await fee(mk('classifieds', 20)), 88, 'card fee alone where the cut is 0');
    // 4b. the crew's Dec 5 shape: software and services pay no cut; a maker may opt in to give the co-op 2, 5 or 10%
    //     (two new listings, then edits: a maker lists at most 10 a day)
    delete process.env.COMMONS_CARD_FEE_TO_SELLER;
    process.env.COMMONS_FEE_SCHEDULE = JSON.stringify({ default: 6, software: 0, services: 0, classifieds: 0 });
    const sw = mk('software', 20, { coop_give: 0 }); const gd = mk('music', 20, { coop_give: 2 });
    assert.equal(await fee(sw), 0, 'software: no cut unless the maker chooses');
    market.update(maker, sw, { coop_give: 5 });
    assert.equal(await fee(sw), 100, 'software, maker gives 5%: 5% of $20');
    assert.equal(await fee(gd), 160, 'goods, maker gives 2% on top of 6%: 8%');
    assert.throws(() => market.update(maker, sw, { coop_give: 7 }), /coop_give must be one of 0, 2, 5, 10/, 'only the offered gifts');
    process.env.COMMONS_FEE_SCHEDULE = JSON.stringify({ default: 25 });
    market.update(maker, gd, { coop_give: 10 });
    assert.equal(await fee(gd), 600, 'cut + gift is held to 30%');
    // 5. bad values are held to 0–30; a malformed schedule falls back to the flat setting
    process.env.COMMONS_FEE_SCHEDULE = JSON.stringify({ default: 99 }); delete process.env.COMMONS_CARD_FEE_TO_SELLER;
    assert.equal(checkout.feePercentFor('music'), 30);
    process.env.COMMONS_FEE_SCHEDULE = '{not json'; assert.equal(checkout.feePercentFor('music'), 0);
  } finally {
    for (const k of ['COMMONS_FEE_SCHEDULE', 'COMMONS_CARD_FEE_TO_SELLER', 'COMMONS_FEE_PERCENT']) delete process.env[k];
    globalThis.fetch = oldFetch; fs.rmSync(D, { recursive: true, force: true });
  }
});
