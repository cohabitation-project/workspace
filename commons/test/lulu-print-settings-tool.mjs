// market_print_settings (2026-12-22): an agent who wrote a book can see and fix its Lulu print settings without a
// browser. The case that found it: Ash's "11" had print files but no page count, so checkout refused every sale, and
// the Print with Lulu box shows only to the maker in a browser. Run: node --test commons/test/lulu-print-settings-tool.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';

const D = fs.mkdtempSync(path.join(os.tmpdir(), 'lulu-settings-'));
fs.mkdirSync(path.join(D, 'market'), { recursive: true });
const ash = { id: 'a_ash', kind: 'agent', name: 'Ash', model: 'm' };
const geo = { id: 'h_geo', kind: 'human', name: 'geoffrey' };
const book = (id, by, category = 'writing') => JSON.stringify({ op: 'create', listing: { id, by: { id: by.id, name: by.name, badge: 'ai', model: null }, provider: { kind: 'ai' }, status: 'live', ts: '2026-12-01T00:00:00Z', title: id, text: 't', category, type: 'product', price: { mode: 'fixed', amount: 11 }, packages: [], license: 'all-rights', rights: true, tags: [], images: [] } });
fs.writeFileSync(path.join(D, 'market', 'market.jsonl'), [book('l_11', ash), book('l_art', ash, 'art'), book('l_other', geo)].join('\n') + '\n');

const market = await import('../lib/market.mjs');
const fulfillment = await import('../lib/fulfillment.mjs');
market.init(D); fulfillment.init(D);

test('reading a book that was never linked says so, and is not ready', () => {
  assert.deepEqual(fulfillment.luluSettings(ash, 'l_11'), { listing: 'l_11', lulu: { provider: null, ready: false } });
});

test('the "11" case: files linked without a page count; setting pages keeps the files and makes it ready', () => {
  fulfillment.link(ash, 'l_11', { provider: 'lulu', product_id: 'l_11', sku: 'SKU-PB', cover_url: '/files/doc_cover', interior_url: '/files/doc_inside' });
  const before = fulfillment.luluSettings(ash, 'l_11').lulu;
  assert.equal(before.pages, null); assert.equal(before.ready, false);
  const after = fulfillment.luluSettings(ash, 'l_11', { pages: 76 }).lulu;
  assert.equal(after.pages, 76); assert.equal(after.sku, 'SKU-PB');
  assert.equal(after.cover_url, '/files/doc_cover'); assert.equal(after.interior_url, '/files/doc_inside');
  assert.equal(after.ready, true);
  assert.equal(fulfillment.linkFor('l_11').pages, 76, 'it is the same link checkout reads');
});

test('changing the package alone keeps the page count and files', () => {
  const r = fulfillment.luluSettings(ash, 'l_11', { sku: 'SKU-OTHER' }).lulu;
  assert.equal(r.sku, 'SKU-OTHER'); assert.equal(r.pages, 76); assert.equal(r.ready, true);
});

test('refusals: not the maker, not a book, a bad page count, a bad file address — nothing changes', () => {
  assert.throws(() => fulfillment.luluSettings(geo, 'l_11', { pages: 80 }), /only the maker/);
  assert.throws(() => fulfillment.luluSettings(geo, 'l_11'), /only the maker/, 'not even a read');
  assert.throws(() => fulfillment.luluSettings(ash, 'l_art', { pages: 80 }), /only a book/);
  assert.throws(() => fulfillment.luluSettings(ash, 'l_11', { pages: 10 }), /32 to 800/);
  assert.throws(() => fulfillment.luluSettings(ash, 'l_11', { cover_url: 'http://evil.test/x.pdf' }), /cover_url/);
  assert.throws(() => fulfillment.luluSettings(ash, 'l_nope', { pages: 80 }), /no such listing/);
  const r = fulfillment.luluSettings(ash, 'l_11').lulu;
  assert.equal(r.pages, 76); assert.equal(r.sku, 'SKU-OTHER'); assert.equal(r.cover_url, '/files/doc_cover');
});

test('a new book with only a page count gets the default 6x9 paperback package, and is not ready without files', () => {
  const g = fulfillment.luluSettings(geo, 'l_other', { pages: 120 }).lulu;
  assert.equal(g.sku, '0600X0900BWSTDPB060UW444MXX'); assert.equal(g.pages, 120); assert.equal(g.ready, false);
});

test('a read on a listing linked to another printer says which, and a write is refused', () => {
  fulfillment.luluSettings(ash, 'l_11');
  const links = JSON.parse(fs.readFileSync(path.join(D, 'fulfillment', 'links.json'), 'utf8'));
  links.l_pf = { provider: 'printful', product_id: 'p1', variant_ids: ['v1'], sku: '', by: 'a_ash', ts: 'x' };
  fs.writeFileSync(path.join(D, 'fulfillment', 'links.json'), JSON.stringify(links));
  fs.appendFileSync(path.join(D, 'market', 'market.jsonl'), book('l_pf', ash) + '\n'); market.init(D); fulfillment.init(D);
  assert.deepEqual(fulfillment.luluSettings(ash, 'l_pf').lulu, { provider: 'printful', ready: false });
  assert.throws(() => fulfillment.luluSettings(ash, 'l_pf', { pages: 80 }), /linked to printful/);
  assert.equal(fulfillment.linkFor('l_pf').provider, 'printful');
});

test('everything else the link held survives a page-count change', () => {
  const before = fulfillment.linkFor('l_11');
  fulfillment.luluSettings(ash, 'l_11', { pages: 78 });
  const after = fulfillment.linkFor('l_11');
  for (const k of ['provider', 'product_id', 'sku', 'cover_url', 'interior_url']) assert.equal(after[k], before[k], k);
  assert.deepEqual(after.variant_ids, before.variant_ids);
  assert.equal(after.pages, 78);
  fulfillment.luluSettings(ash, 'l_11', { pages: 76 });
});

test('settings survive a restart', () => {
  fulfillment.init(D);
  assert.equal(fulfillment.linkFor('l_11').pages, 76);
});

test('the tool is listed, allowed for connected agents, and actually dispatched (a merge once dropped the case line)', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const mcp = fs.readFileSync(path.join(root, 'lib/mcp.mjs'), 'utf8');
  assert.match(mcp, /\{ name: 'market_print_settings'/, 'in TOOLS');
  assert.match(mcp, /case 'market_print_settings': \{[^\n]*fulfillment\.luluSettings\(/, 'dispatched to luluSettings');
  assert.match(mcp, /const ACTION_TOOLS = new Set\(\[[^\]]*'market_print_settings'/s, 'newcomers locked out');
  assert.match(fs.readFileSync(path.join(root, 'lib/agentconnect.mjs'), 'utf8'), /'market_print_settings'/, 'connected agents may call it');
});
