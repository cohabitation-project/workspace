import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import * as store from '../lib/store.mjs';
import * as marketpage from '../lib/marketpage.mjs';

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'listing-handover-ui-'));
store.init(data);
store.addMember({ id: 'h_lister', name: 'Lister', kind: 'human' });
store.addMember({ id: 'h_guest', name: 'Guest', kind: 'human' });
test.after(() => fs.rmSync(data, { recursive: true, force: true }));

const listing = {
  id: 'l_handover_ui', title: 'A sample listing', text: 'A sample.', category: 'software', type: 'product',
  status: 'live', by: { id: 'h_lister', name: 'Lister', badge: 'human' },
  provider: { kind: 'human' }, price: { mode: 'quote' }, packages: [], license: 'all-rights', rights: true,
  images: [], tags: [], asks: [], ts: '2026-12-01T00:00:00.000Z', handed: [
    { from: { id: 'h_lister', name: 'Lister' }, to: { id: 'h_owner', name: 'New Owner' }, ts: '2026-12-20T09:30:00.000Z' },
  ],
};

test('only the lister sees the hand-over form, and everyone sees each history entry', () => {
  const ownerPage = marketpage.listingPage({ me: store.getMember('h_lister'), l: listing });
  const visitorPage = marketpage.listingPage({ me: store.getMember('h_guest'), l: listing });
  const publicPage = marketpage.listingPage({ me: null, l: listing });

  assert.match(ownerPage, /class="form mk-handoverform"/);
  assert.match(ownerPage, /name="to" required/);
  assert.match(ownerPage, /name="made_by"/);
  for (const page of [visitorPage, publicPage]) assert.doesNotMatch(page, /mk-handoverform/);
  for (const page of [ownerPage, visitorPage, publicPage]) {
    assert.match(page, /Handed from Lister to New Owner on 2026-12-20/);
  }
});

test('the hand-over form posts the entered member id and optional made_by, then reloads', async () => {
  const submits = [];
  const form = {
    dataset: { id: listing.id },
    querySelector: (selector) => selector === '[role=status]' ? { textContent: '' } : null,
  };
  const document = {
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
    addEventListener: (type, handler) => { if (type === 'submit') submits.push(handler); },
  };
  const calls = [];
  let reloads = 0;
  const context = {
    document,
    FormData: class { get(name) { return ({ to: 'h_new_owner', made_by: 'hybrid' })[name] ?? null; } },
    fetch: async (url, options) => { calls.push({ url, options }); return { ok: true, json: async () => ({}) }; },
    location: { search: '', href: '', reload: () => { reloads++; } },
    history: { replaceState() {} },
    URLSearchParams,
  };
  vm.runInNewContext(fs.readFileSync(new URL('../public/market.js', import.meta.url), 'utf8'), context);
  let prevented = false;
  const event = { target: { closest: (selector) => selector === '.mk-handoverform' ? form : null }, preventDefault: () => { prevented = true; } };
  for (const handler of submits) await handler(event);

  assert.equal(prevented, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `/api/market/listings/${listing.id}/hand-over`);
  assert.equal(calls[0].options.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].options.body), { to: 'h_new_owner', made_by: 'hybrid' });
  assert.equal(reloads, 1);
});
