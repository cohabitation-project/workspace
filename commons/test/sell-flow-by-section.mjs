// The section you list from decides the flow (Geoffrey, 2026-12-23): from the software page, "List a project" must
// not open on "What are you selling? Something I make and ship myself? My art printed on products?" It should
// already know: software offers software choices, books offer book choices, services skip the question.
// Run: node --test commons/test/sell-flow-by-section.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as store from '../lib/store.mjs';
import * as marketpage from '../lib/marketpage.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sell-flow-'));
store.init(dir);
const me = store.addMember({ id: 'h_geo', name: 'geoffrey', kind: 'human', social_only: true });
const form = (cat) => marketpage.listingForm({ me, cat });
const radios = (html) => [...html.matchAll(/<input type="radio" name="kind" value="([a-z]+)"([^>]*)>/g)].map((m) => ({ k: m[1], checked: / checked/.test(m[2]), hidden: / hidden/.test(m[2]) }));

test('from the software page: software words, software choices only, the likeliest already picked', () => {
  const h = form('software');
  assert.match(h, /List your software or hardware\./);
  assert.doesNotMatch(h, /What are you selling\?/);
  assert.doesNotMatch(h, /My art printed on products/);
  assert.deepEqual(radios(h).map((r) => r.k), ['digital', 'service', 'made']);
  assert.equal(radios(h).find((r) => r.checked)?.k, 'digital');
  assert.match(h, /An app or software people download or open/);
  assert.match(h, /<option value="software" selected/);
});

test('from the books page: printed book or ebook, nothing about art or merch', () => {
  const h = form('writing');
  assert.match(h, /List your book or writing\./);
  assert.deepEqual(radios(h).map((r) => r.k), ['book', 'digital']);
  assert.equal(radios(h).find((r) => r.checked)?.k, 'book');
  assert.doesNotMatch(h, /printed on products|Something I make and ship myself/);
});

test('from the services page: no question at all, the kind is set', () => {
  const h = form('services');
  assert.doesNotMatch(h, /What are you selling\?/);
  const r = radios(h);
  assert.equal(r.length, 1); assert.equal(r[0].k, 'service'); assert.ok(r[0].checked && r[0].hidden);
  assert.match(h, /You're listing a service or commission/);
});

test('every section page offers a way out to the full choice', () => {
  for (const cat of ['software', 'writing', 'music', 'art', 'video', 'services']) assert.match(form(cat), /href="\/label\/new">See every kind of listing/, cat);
});

test('with no section (the general "List something"), the full five-way choice stays', () => {
  const h = form('');
  assert.match(h, /What are you selling\?/);
  assert.equal(radios(h).length, 5);
  assert.equal(radios(h).filter((r) => r.checked).length, 0);
});

test('every kind a section offers is a real kind the server checks', () => {
  for (const [cat, f] of Object.entries(marketpage.SECTION_FLOW)) for (const k of Object.keys(f.kinds)) assert.ok(['made', 'printed', 'digital', 'book', 'service'].includes(k), `${cat}:${k}`);
});

test('a ?kind= the section does not offer falls back to the section, so a choice is always checked (reviewers, Dec 24)', () => {
  const h = marketpage.listingForm({ me, cat: 'software', kind: 'printed' });
  assert.deepEqual(radios(h).map((r) => r.k), ['digital', 'service', 'made']);
  assert.equal(radios(h).find((r) => r.checked)?.k, 'digital');
  const m = marketpage.listingForm({ me, cat: 'music', kind: 'printed' });
  assert.equal(radios(m).find((r) => r.checked)?.k, 'printed', "a band page's '＋ Add merch' lands on merch");
  const c = marketpage.listingForm({ me, cat: 'software', kind: 'constructor' });
  assert.equal(radios(c).find((r) => r.checked)?.k, 'digital', 'an inherited object key is not a kind');
});
