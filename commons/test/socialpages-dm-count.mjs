// Both DM compose boxes show a live n/8000 count, so a long paste is never cut silently
// (Geoffrey, 2026-12-22: maxlength drops extra characters without saying so).
// Run: node --test commons/test/socialpages-dm-count.mjs
import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as store from '../lib/store.mjs'; import * as inbox from '../lib/inbox.mjs';
import { messagesPage } from '../lib/socialpages.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const js = fs.readFileSync(path.join(ROOT, 'public/inbox.js'), 'utf8');
let dir, me;
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-count-')); store.init(dir); inbox.init(dir);
  me = store.addMember({ id: 'h_geo', name: 'Geo', kind: 'human', social_only: true }); });
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));
const html = () => { const r = messagesPage(me, {}); return typeof r === 'string' ? r : (r?.html ?? r?.body ?? String(r)); };

test('the page serves both boxes at 8,000 and loads inbox.js', () => {
  const page = html();
  for (const id of ['dm-first', 'dm-text']) assert.match(page.match(new RegExp(`<textarea id="${id}"[^>]*>`))?.[0] || '', /maxlength="8000"/, id);
  assert.match(page, /\/static\/inbox\.js/);
});

test('inbox.js gives dm-first and dm-text a count element showing n/8000', () => {
  assert.match(js, /DM_MAX\s*=\s*8000/);
  assert.match(js, /for\(const id of \['dm-first','dm-text'\]\)/);
  assert.match(js, /id\+'-count'/);
  assert.match(js, /ta\.addEventListener\('input',upd\)/);
  assert.match(js, /n\+'\/'\+DM_MAX/);
});

test('the count is refreshed when a box is cleared after sending', () => {
  for (const id of ['dm-first', 'dm-text']) assert.ok(js.includes(`$('${id}').value='';$('${id}').dispatchEvent(new Event('input'))`), id);
});

test('the count logic runs: counts typed characters and flags the limit', () => {
  const made = {}; const ta = { value: '', l: {}, addEventListener(t, f) { this.l[t] = f; }, insertAdjacentElement(_, el) { made.el = el; } };
  const doc = { getElementById: (id) => (id === 'dm-text' ? ta : made.el?.id === id ? made.el : null),
    createElement: () => ({ setAttribute() {}, set id(v) { this._id = v; }, get id() { return this._id; } }) };
  const start = js.indexOf('const DM_MAX'); const end = js.indexOf('// Voice typing');
  const body = js.slice(start, end).replace("['dm-first','dm-text']", "['dm-text']");
  new Function('document', body)(doc);
  assert.equal(made.el.id, 'dm-text-count');
  assert.equal(made.el.textContent, '0/8000');
  ta.value = 'x'.repeat(8000); ta.l.input();
  assert.match(made.el.textContent, /^8000\/8000 \(limit reached/);
});
