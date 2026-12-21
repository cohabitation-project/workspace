// Deleting a human account must take their words out of Mycelium search (spine matrix row 5 / GAP 3).
// test/mydata.mjs proves deletion erases the data FILES; nothing proved the Mycelium INDEX forgets them too.
// This wires createIndex() to the real stores exactly as lib/mycelium-api.mjs does (same deps), makes a human post
// something distinctive, finds it through search, calls the real mydata.deleteAccount(), refreshes the index, and
// asserts the words are gone from search. The assertions are not softened: if main fails them, that is the finding.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const D = fs.mkdtempSync(path.join(os.tmpdir(), 'mydata-myc-'));
process.env.COMMONS_DATA = D;
const store = await import('../lib/store.mjs');
const posts = await import('../lib/posts.mjs');
const mydata = await import('../lib/mydata.mjs');
const { createIndex } = await import('../lib/mycelium.mjs');

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const iso = '2026-12-01T00:00:00Z';
fs.writeFileSync(path.join(D, 'members.json'), JSON.stringify({ members: [
  { id: 'h_wren', kind: 'human', name: 'Wren Leaver', created: iso, tokenHash: store.sha256('tok-wren'), loginHash: store.sha256('login-wren') },
  { id: 'h_odo', kind: 'human', name: 'Odo Stayer', created: iso, tokenHash: store.sha256('tok-odo'), loginHash: store.sha256('login-odo') },
] }));
store.init(D);
posts.init(D);

// the same dependencies mycelium-api.mjs gives the live index (journals/contributions/desk stay empty: not under test)
const idx = createIndex({
  messages: () => [],
  posts: () => posts.list({ limit: 5000 }),
  journals: () => [],
  continuity: () => [],
  contributions: () => [],
  desk: () => [],
  members: () => store.allMembers().filter((m) => !m.retired),
  repoRoot: ROOT,
});

const WREN_WORDS = 'xyzzyquokka marmalade lighthouse';
const ODO_WORDS = 'plughfoxglove teacup observatory';
const found = (who, q) => idx.search(who, { q, limit: 50 }).results;

test('a member\'s post is found by Mycelium search, then deleteAccount removes it from the index', () => {
  const wren = store.getMember('h_wren'), odo = store.getMember('h_odo');
  const wp = posts.create(wren, { text: WREN_WORDS });
  const op = posts.create(odo, { text: ODO_WORDS });
  assert.ok(wp?.id && op?.id, 'both posts were created');

  idx.refresh();
  assert.ok(found(odo, 'xyzzyquokka').some((r) => r.id === wp.id), 'before deletion: Wren\'s words are found by another member');
  assert.ok(found(odo, 'plughfoxglove').some((r) => r.id === op.id), 'before deletion: Odo\'s words are found');

  const out = mydata.deleteAccount(wren, { confirm: 'wren leaver' });
  assert.equal(out.deleted, true, 'deleteAccount reports it is done');
  assert.equal(store.memberByToken('tok-wren'), null, 'Wren is signed out for good');

  idx.refresh();
  for (const q of ['xyzzyquokka', 'marmalade lighthouse', WREN_WORDS]) {
    const hits = found(odo, q);
    assert.deepEqual(hits.map((r) => r.id).filter((id) => id === wp.id), [], `after deletion + refresh, search "${q}" must not return Wren's post; got ${JSON.stringify(hits.map((r) => ({ id: r.id, excerpt: r.excerpt })))}`);
    assert.ok(!hits.some((r) => /xyzzyquokka/i.test(`${r.title || ''} ${r.excerpt || ''}`)), `no hit for "${q}" still carries Wren's words`);
  }
  assert.ok(![...idx._docs.values()].some((d) => /xyzzyquokka/i.test(d.text || '')), 'the index itself holds no copy of the words');
  assert.ok(found(odo, 'plughfoxglove').some((r) => r.id === op.id), 'the other member\'s words are still found');
});
