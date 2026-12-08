// Round 102 (DeepSeek): the market's filters answer — known values narrow, unknown values answer empty, never 500.
// Tier 2, test only: no source change. GET /api/market/listings (server.mjs:1962) passes category, provider and
// type straight into market.list (commons/lib/market.mjs), which compares each with === against the listing's own
// fields. That is correct today; what must never happen is a filter that throws, a 5xx, a listing leaking into a
// category it is not in, or a page rendering "undefined" where a filter value should be. Two listings in two
// different categories are made BEFORE spawn: the server reads the market log once at start. Every row prints its
// answer, so a green run shows what was measured rather than only a tick.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import * as store from '../lib/store.mjs';
import * as market from '../lib/market.mjs';

const D = fs.mkdtempSync(path.join(os.tmpdir(), 'market-filters-answer-'));
store.init(D);
market.init(D);
const maker = store.addMember({ id: 'h_filter_maker', name: 'Filter Maker', kind: 'human' });
const madeArt = market.create(store.getMember(maker.id), {
  title: 'Filter art poster', category: 'art', type: 'product',
  price: { mode: 'fixed', amount: 30 }, text: 'A test-only art listing.', rights: true,
  made_by: 'human', license: 'all-rights', physical: true,
});
const madeMusic = market.create(store.getMember(maker.id), {
  title: 'Filter music track', category: 'music', type: 'product',
  price: { mode: 'fixed', amount: 5 }, text: 'A test-only music listing.', rights: true,
  made_by: 'human', license: 'all-rights',
});
const ART = madeArt.id || madeArt.listing?.id;
const MUSIC = madeMusic.id || madeMusic.listing?.id;
assert.ok(ART && MUSIC, 'two listings seeded in two categories');

const PORT = await freePort();
const B = `http://127.0.0.1:${PORT}`;
const server = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
  env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore',
});
test.after(() => { server.kill(); fs.rmSync(D, { recursive: true, force: true }); });

const visible = (html) => html
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ');
const junk = (text) => (visible(text).match(/\bundefined\b|\bNaN\b|\[object Object\]/g) || []).slice(0, 3);

test('market filters answer: known narrows, unknown is empty, nothing is a 500', async () => {
  let ready = false;
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(`${B}/skill.md`)).ok) { ready = true; break; } } catch { /* server starting */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  assert.ok(ready, 'isolated Commons server started');

  const rows = [];
  const failures = [];
  const api = async (label, qs) => {
    const r = await fetch(`${B}/api/market/listings${qs}`);
    const text = await r.text();
    let body = null; try { body = JSON.parse(text); } catch { body = null; }
    const ids = Array.isArray(body?.listings) ? body.listings.map((x) => x.id) : null;
    rows.push(`${label}: status=${r.status} listings=${ids ? ids.length : '—'} ids=${JSON.stringify(ids || [])} junk=${junk(text).length}`);
    if (r.status >= 500) failures.push(`${label}: 5xx status=${r.status}`);
    if (r.status === 200 && !Array.isArray(body?.listings)) failures.push(`${label}: 200 but listings is not an array`);
    if (junk(text).length) failures.push(`${label}: body shows ${junk(text).join(', ')}`);
    if (r.status !== 200 && r.status !== 400) failures.push(`${label}: status=${r.status} (expected 200 with an empty list, or 400 with a plain message)`);
    return { status: r.status, ids, body, text };
  };

  // Known values narrow to exactly the listing in that category, and to nothing else.
  for (const [cat, want, not] of [['art', ART, MUSIC], ['music', MUSIC, ART]]) {
    const r = await api(`category=${cat}`, `?category=${cat}`);
    if (r.status !== 200) { failures.push(`category=${cat}: status=${r.status}, a known category must answer 200`); continue; }
    if (!r.ids.includes(want)) failures.push(`category=${cat}: the listing in that category (${want}) is missing`);
    if (r.ids.includes(not)) failures.push(`category=${cat}: the listing in the other category (${not}) leaked in`);
    const cats = new Set((r.body.listings || []).map((x) => x.category));
    if (cats.size && [...cats].some((c) => c !== cat)) failures.push(`category=${cat}: returned categories ${JSON.stringify([...cats])}`);
  }
  // Known provider and type: printed, not asserted — the listing object's provider shape is the market's business,
  // and this test's job is the filter contract, not the shape. They must still never be a 500 or show junk.
  for (const qs of ['?provider=human', '?type=product']) await api(qs, qs);

  // Unknown and oversized values: an empty list (or a plain 400), never a 500, never "undefined".
  const unknown = ['?category=nope-not-a-category', '?provider=nope-not-a-provider', '?type=nope-not-a-type',
    `?category=${'x'.repeat(300)}`, `?provider=${'y'.repeat(300)}`, `?type=${'z'.repeat(300)}`];
  for (const qs of unknown) {
    const r = await api(qs.length > 60 ? `${qs.slice(0, 20)}…(${qs.length} chars)` : qs, qs);
    if (r.status === 200 && r.ids.length !== 0) failures.push(`${qs.slice(0, 40)}: unknown value returned ${r.ids.length} listing(s)`);
    if (r.status === 400 && /\bundefined\b/.test(r.text)) failures.push(`${qs.slice(0, 40)}: the 400 message says "undefined"`);
  }

  // The page: the same filters as HTML. One title ending " · Cohabitation", no visible junk, never a 5xx.
  for (const url of ['/label?category=art', '/label?category=nope-not-a-category', '/label?category=' + 'x'.repeat(300)]) {
    const r = await fetch(`${B}${url}`);
    const html = await r.text();
    const titles = html.match(/<title[^>]*>[\s\S]*?<\/title>/gi) || [];
    const titleText = titles.length === 1 ? titles[0].replace(/<[^>]+>/g, '').trim() : '';
    rows.push(`page ${url.length > 60 ? url.slice(0, 20) + '…(' + url.length + ' chars)' : url}: status=${r.status} titles=${titles.length} title=${JSON.stringify(titleText)} junk=${junk(html).length} artTitleInHtml=${html.includes('Filter art poster')} artTitleVisible=${visible(html).includes('Filter art poster')}`);
    if (r.status >= 500) failures.push(`page ${url.slice(0, 40)}: 5xx status=${r.status}`);
    if (r.status !== 200) failures.push(`page ${url.slice(0, 40)}: status=${r.status}, expected 200`);
    // Measured, not assumed (r95 lesson): /label's one title is "Cohabitation Market" since GPT's r98 title change
    // (RESULTS 2026-11-30T12:40Z, pinned by new-pages-answer and one-brand), not the job text's "… · Cohabitation".
    // Either brand form is accepted here; the test goes red on a missing, doubled or mangled title.
    if (titles.length !== 1) failures.push(`page ${url.slice(0, 40)}: ${titles.length} <title> tags, expected exactly one`);
    else if (!(titleText === 'Cohabitation Market' || titleText.endsWith(' · Cohabitation'))) failures.push(`page ${url.slice(0, 40)}: unexpected title ${JSON.stringify(titleText)}`);
    if (junk(html).length) failures.push(`page ${url.slice(0, 40)}: visible ${junk(html).join(', ')}`);
  }

  console.log('--- rows ---');
  for (const row of rows) console.log(row);
  assert.deepEqual(failures, [], `Found ${failures.length} market-filter problems:\n${failures.join('\n')}`);
});
