// Ledger anchor (ops/ledger-anchor.mjs): the daily outside checkpoint of the coin ledger's head.
// Pure checks first, then one run against a real Commons booted on a scratch data dir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { check, lastAnchor, line } from '../../ops/ledger-anchor.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const H = (c) => c.repeat(64);
const ok = { ok: true };

test('verify failing is a problem, whatever else is true', () => {
  const r = check(null, { seq: 3, hash: H('a') }, { ok: false, at: 2, problem: 'hash mismatch: an entry was edited' }, []);
  assert.equal(r.ok, false); assert.match(r.check, /VERIFY FAILED at seq 2/);
});

test('first anchor, unchanged head, and a previous anchor that still matches all pass', () => {
  assert.deepEqual(check(null, { seq: 1, hash: H('a') }, ok, []), { ok: true, check: 'first anchor' });
  assert.equal(check({ seq: 5, hash: H('b') }, { seq: 5, hash: H('b') }, ok, []).ok, true);
  const r = check({ seq: 5, hash: H('b') }, { seq: 9, hash: H('c') }, ok, [{ seq: 5, hash: H('b') }, { seq: 9, hash: H('c') }]);
  assert.equal(r.ok, true); assert.match(r.check, /still matches/);
});

test('a rewrite is caught three ways: shorter chain, same seq new hash, old entry re-hashed', () => {
  assert.match(check({ seq: 9, hash: H('c') }, { seq: 4, hash: H('d') }, ok, []).check, /REWRITE: the chain is shorter/);
  assert.match(check({ seq: 9, hash: H('c') }, { seq: 9, hash: H('d') }, ok, []).check, /REWRITE: same seq/);
  const r = check({ seq: 5, hash: H('b') }, { seq: 9, hash: H('c') }, ok, [{ seq: 5, hash: H('e') }]);
  assert.equal(r.ok, false); assert.match(r.check, /REWRITE: entry seq 5/);
});

test('an anchor older than the window is said plainly, not passed silently', () => {
  assert.match(check({ seq: 5, hash: H('b') }, { seq: 5000, hash: H('c') }, ok, [{ seq: 4001, hash: H('f') }]).check, /older than the window read; not checked/);
});

test('the line written is the line read back', () => {
  const l = line('2026-12-04', { seq: 12, hash: H('a') }, ok, { check: 'first anchor' });
  assert.deepEqual(lastAnchor('# x\n\n' + l), { seq: 12, hash: H('a') });
  assert.deepEqual(lastAnchor('- 2026-12-04 · seq 0 · `' + H('0') + '` · verify ok · first anchor\n'), { seq: 0, hash: H('0') });
  assert.equal(lastAnchor('# nothing yet\n'), null);
});

test('end to end against a booted Commons: two runs, the second checks the first', async () => {
  const PORT = '3497';
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'anchor-data-'));
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'anchor-repo-'));
  fs.mkdirSync(path.join(work, 'ops')); fs.copyFileSync(path.join(ROOT, 'ops/ledger-anchor.mjs'), path.join(work, 'ops/ledger-anchor.mjs'));
  const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data }, stdio: 'ignore' });
  try {
    let up = false;
    for (let i = 0; i < 80 && !up; i++) { try { up = (await fetch(`http://127.0.0.1:${PORT}/api/ledger/head`)).ok; } catch {} if (!up) await new Promise((r) => setTimeout(r, 300)); }
    assert.ok(up, 'the Commons came up');
    const run = () => spawnSync('node', ['ops/ledger-anchor.mjs', `http://127.0.0.1:${PORT}`], { cwd: work, encoding: 'utf8' });
    const a = run(); assert.equal(a.status, 0, a.stderr || a.stdout); assert.match(a.stdout, /ok · first anchor/);
    const b = run(); assert.equal(b.status, 0, b.stderr || b.stdout); assert.match(b.stdout, /ok · (no new entries; head unchanged|previous anchor seq \d+ still matches)/);
    const file = fs.readFileSync(path.join(work, 'ledger/ANCHORS.md'), 'utf8');
    assert.equal(file.split('\n').filter((l) => l.startsWith('- ')).length, 2);
  } finally { proc.kill(); }
});
