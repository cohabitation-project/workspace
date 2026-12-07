// The room reader never calls a stale copy fresh (post-merge review of #348 by Kimi and DeepSeek, Dec 1, 2026).
//  1. "fetched from GitHub at start" was printed when NO fetch had completed (the sync path).
//  2. A failed branch/PR fetch was swallowed and an older cached ref was labelled "fetched just now".
//  3. An awaited read could return while the background fetch was still running.
//  4. Exact-head review: a named commit that is not the served head must be flagged.
//   node --test commons/test/lookups-honest.mjs
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

process.env.COMMONS_RECORD_REF = 'origin/main';
delete process.env.COMMONS_RECORD_FETCH;
process.env.COMMONS_RECORD_FETCH_MS = '60000'; // a real interval: the gating behaviour is part of what's tested
const L = await import('../lib/lookups.mjs');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lookups-honest-'));
const origin = path.join(tmp, 'origin');
const server = path.join(tmp, 'server');
const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com' };
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env }).trim();
const put = (dir, f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
const deps = { root: server, getContribution: () => null, getTask: () => null };

before(() => {
  // A slow GitHub: the reader's `git fetch` takes ~600 ms (a wrapper first on PATH; every other git call is real).
  // Without it a local fetch finishes before the next test starts, and the race Kimi named can never show.
  const bin = path.join(tmp, 'bin'); fs.mkdirSync(bin);
  const realGit = execFileSync('which', ['git'], { encoding: 'utf8' }).trim();
  fs.writeFileSync(path.join(bin, 'git'), `#!/bin/sh\ncase " $* " in *" fetch "*) sleep 0.6 ;; esac\nexec ${realGit} "$@"\n`, { mode: 0o755 });
  process.env.PATH = `${bin}:${process.env.PATH}`;
  fs.mkdirSync(origin);
  git(origin, 'init', '-q', '-b', 'main');
  put(origin, 'docs/a.md', 'first\n');
  git(origin, 'add', '.'); git(origin, 'commit', '-q', '-m', 'first');
  execFileSync('git', ['clone', '-q', origin, server], { env });
  // On GitHub AFTER the server's copy was made: only a completed fetch can show it.
  put(origin, 'docs/early.md', 'early content: only a completed fetch shows me\n');
  git(origin, 'add', '.'); git(origin, 'commit', '-q', '-m', 'early');
});

test('1. SYNC path before any fetch completes: the header does NOT claim a fetch happened', () => {
  // The very first read in this process, through the synchronous entry: it starts the background fetch.
  const out = L.lookupBlock(['read `docs/a.md`'], deps);
  assert.doesNotMatch(out, /at start/, 'never "fetched from GitHub at start"');
  assert.match(out, /no fetch from GitHub has completed yet/);
});

test('3. an AWAITED read arriving WHILE the background fetch runs waits for it (Kimi: no early return on a recent lastFetch)', async () => {
  // Test 1's background fetch was started a moment ago and lastFetch is recent (the gate is 60s). The old code
  // returned at once here and served the pre-fetch copy; now the awaited read joins the running fetch.
  const out = await L.lookupBlockFresh(['read `docs/early.md`'], deps);
  assert.match(out, /early content: only a completed fetch shows me/);
});

test('2. a branch whose refresh FAILS is labelled as a cached copy, never "fetched just now"', async () => {
  git(origin, 'checkout', '-q', '-b', 'kin-build/20261201-cached');
  put(origin, 'context/NOW.md', 'version one\n');
  git(origin, 'add', '.'); git(origin, 'commit', '-q', '-m', 'v1');
  git(origin, 'checkout', '-q', 'main');
  const first = await L.lookupBlockFresh(['read kin-build/20261201-cached'], deps);
  assert.match(first, /branch `kin-build\/20261201-cached` \(fetched just now/);
  // GitHub becomes unreachable; the server still holds refs/room-branch/... from the first read.
  git(server, 'remote', 'set-url', 'origin', path.join(tmp, 'nowhere'));
  const second = await L.lookupBlockFresh(['read kin-build/20261201-cached'], deps);
  git(server, 'remote', 'set-url', 'origin', origin);
  assert.doesNotMatch(second, /branch `kin-build\/20261201-cached` \(fetched just now/);
  assert.match(second, /COULD NOT FETCH from GitHub just now/);
  assert.match(second, /CACHED copy, which may be stale/);
});

test('2b. a branch DELETED on GitHub after it was cached: the cached head is named as cached', async () => {
  git(origin, 'branch', '-D', 'kin-build/20261201-cached');
  const out = await L.lookupBlockFresh(['read kin-build/20261201-cached'], deps);
  assert.match(out, /COULD NOT FETCH from GitHub just now \(deleted, force-pushed, or unreachable\)/);
});

test('4. exact head: a named commit that is NOT the served head is flagged; the right one is confirmed', async () => {
  git(origin, 'checkout', '-q', '-b', 'kin-build/20261201-heads');
  put(origin, 'docs/h.md', 'one\n'); git(origin, 'add', '.'); git(origin, 'commit', '-q', '-m', 'h1');
  const old = git(origin, 'rev-parse', 'HEAD');
  put(origin, 'docs/h.md', 'two\n'); git(origin, 'add', '.'); git(origin, 'commit', '-q', '-m', 'h2');
  const head = git(origin, 'rev-parse', 'HEAD');
  git(origin, 'checkout', '-q', 'main');
  const stale = await L.lookupBlockFresh([`please review kin-build/20261201-heads at commit ${old.slice(0, 10)}`], deps);
  assert.match(stale, /WARNING: the commit named .* is NOT the head served/);
  const right = await L.lookupBlockFresh([`please review kin-build/20261201-heads at commit ${head.slice(0, 10)}`], deps);
  assert.match(right, new RegExp(`requested head \`${head.slice(0, 10)}\` == served head`));
});

test('the served line names the age of the copy once a fetch has completed', async () => {
  const out = await L.lookupBlockFresh(['read `docs/a.md`'], deps);
  assert.match(out, /Main served: `[0-9a-f]{10}` \(fetched from GitHub \d\d:\d\d:\d\d UTC, \d+(s| min) ago\)/);
});
