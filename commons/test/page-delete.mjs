// page-delete.mjs (2026-12-05, Geoffrey: "I made this page, I wanted to erase it, and there's no delete").
// A page's sole manager can delete it; nobody else can; a co-run page refuses; Label/seeded pages refuse; the delete
// survives a restart (the log replays it); the name is free again. Then the route and the editor button exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as orgpages from '../lib/orgpages.mjs';

const D = fs.mkdtempSync(path.join(os.tmpdir(), 'page-del-'));
const A = { id: 'h_a', name: 'A' }, B = { id: 'h_b', name: 'B' };
const code = (fn) => { try { fn(); return 0; } catch (e) { return e.status; } };

test('sole manager deletes; others refused; co-run refused; replay keeps it deleted; name reusable', () => {
  orgpages.init(D);
  const p = orgpages.create(A, { kind: 'writing', name: 'Eleven Test' });
  assert.equal(code(() => orgpages.remove(B, p.id)), 403, 'not a manager');
  assert.equal(code(() => orgpages.remove(A, 'nope')), 404);
  const q = orgpages.create(A, { kind: 'writing', name: 'Shared Page' });
  orgpages.systemPatch(q.id, { managers: [{ id: A.id, name: 'A' }, { id: B.id, name: 'B' }] });
  assert.equal(code(() => orgpages.remove(A, q.id)), 409, 'run with others');
  const s = orgpages.create(A, { kind: 'writing', name: 'Seeded One' }); orgpages.systemPatch(s.id, { seeded: true });
  assert.equal(code(() => orgpages.remove(A, s.id)), 400, 'seeded page');
  assert.deepEqual(orgpages.remove(A, p.id), { deleted: true, id: p.id, name: 'Eleven Test' });
  assert.equal(orgpages.get(p.id), null); assert.equal(orgpages.bySlug('eleven-test'), null);
  orgpages.init(D);
  assert.equal(orgpages.get(p.id), null, 'still gone after a restart');
  assert.ok(orgpages.get(q.id), 'the other pages are untouched');
  assert.ok(orgpages.create(A, { kind: 'writing', name: 'Eleven Test' }).id, 'the name is free again');
});

test('the route and the editor button exist', () => {
  const root = path.resolve(import.meta.dirname, '..');
  assert.match(fs.readFileSync(path.join(root, 'server.mjs'), 'utf8'), /app\.delete\('\/api\/pages\/:id', wrap\(\(req\) => orgpages\.remove\(pageWriter\(req\)/);
  assert.match(fs.readFileSync(path.join(root, 'lib/marketpage.mjs'), 'utf8'), /id="pg-delete">Delete this page</);
  const js = fs.readFileSync(path.join(root, 'public/pages.js'), 'utf8');
  assert.match(js, /method: 'DELETE'/); assert.match(js, /window\.confirm\(/, 'asks before deleting');
});
