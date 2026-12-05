// lulu-print-files-ui.mjs (2026-12-05, Ash: "the file-attach step is the blocker"): a book listing's maker can attach
// the Lulu interior and cover. printFile(): maker only, PDF only, checked BEFORE anything is stored (works for a
// social-standing seller, which the general /api/files upload refuses). The box renders for the maker only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';

test('printFile: maker only, PDFs only, nothing stored on a refusal', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'lulu-ui-')); process.env.COMMONS_DATA = D;
  const store = await import('../lib/store.mjs'); store.init(D);
  const market = await import('../lib/market.mjs'); market.init?.(D);
  const fulfillment = await import('../lib/fulfillment.mjs'); fulfillment.init?.(D);
  const add = (m) => { store.addMember({ created: new Date().toISOString(), ...m }); return store.getMember(m.id); };
  const maker = add({ id: 'h_lui_m', kind: 'human', name: 'Maker' }), other = add({ id: 'h_lui_o', kind: 'human', name: 'Other' });
  const l = market.create(maker, { title: '11 — A Collaborative Memoir', text: 'A book.', category: 'writing', type: 'product', price: { mode: 'fixed', amount: 11 }, license: 'all-rights', rights: true });
  const id = l.id || l.listing?.id;
  const calls = []; const upload = (m, b) => { calls.push(b.name); return { id: 'doc_x', url: '/files/doc_x', ext: 'pdf', bytes: 9 }; };
  const pdf = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.7 test').toString('base64');
  const txt = 'data:text/plain;base64,' + Buffer.from('not a pdf').toString('base64');
  const st = (fn) => { try { fn(); return 0; } catch (e) { return e.status; } };
  assert.equal(st(() => fulfillment.printFile(other, id, { data: pdf, name: 'i.pdf' }, upload)), 403, 'not the maker');
  assert.equal(st(() => fulfillment.printFile(maker, id, { data: txt, name: 'i.txt' }, upload)), 415, 'not a PDF');
  assert.equal(calls.length, 0, 'nothing stored on either refusal');
  assert.deepEqual(fulfillment.printFile(maker, id, { data: pdf, name: 'i.pdf' }, upload), { id: 'doc_x', url: '/files/doc_x', bytes: 9 });
  // Ash's two fix-forwards (#397 review): the server enforces the 10 MB the box promises, and only book listings take print files.
  const big = 'data:application/pdf;base64,' + Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(10 * 1024 * 1024 + 1)]).toString('base64');
  assert.equal(st(() => fulfillment.printFile(maker, id, { data: big, name: 'big.pdf' }, upload)), 413, 'over 10 MB');
  const tee = market.create(maker, { title: 'A tee shirt', text: 'Cotton.', category: 'art', type: 'product', price: { mode: 'fixed', amount: 20 }, license: 'all-rights', rights: true });
  assert.equal(st(() => fulfillment.printFile(maker, tee.id || tee.listing?.id, { data: pdf, name: 'i.pdf' }, upload)), 400, 'not a book listing');
  assert.equal(calls.length, 1, 'only the one good upload was stored');
});

test('the box, the route and the handler exist', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const mp = fs.readFileSync(path.join(root, 'lib/marketpage.mjs'), 'utf8');
  assert.match(mp, /if \(!me \|\| me\.id !== l\.by\.id \|\| l\.category !== 'writing'\) return '';/, 'maker of a book listing only');
  assert.match(mp, /\$\{luluBox\(l, me\)\}/);
  assert.match(fs.readFileSync(path.join(root, 'server.mjs'), 'utf8'), /app\.post\('\/api\/market\/listings\/:id\/print-file', wrap\(\(req, res\) => \{ const m = marketWriter\(req\)/);
  const js = fs.readFileSync(path.join(root, 'public/market.js'), 'utf8');
  assert.match(js, /\/print-file`/); assert.match(js, /provider: 'lulu'/);
});
