// The room reader against a real, separate "GitHub" (Dec 1, 2026). Three failures from that day, each a test:
//  1. Reviewers named a BRANCH (kin-build/...) and were given nothing: only PR numbers were recognised.
//  2. "28f92016 does not exist": a commit pushed after the server's last fetch was reported absent.
//  3. Same path, same minute, different bytes: the fetch ran in the background and the read did not wait,
//     and no read said which main it was served.
//   node --test commons/test/lookups-fresh.mjs
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

// lookups.mjs reads these at import time: the record is origin/main, fetched before every read (1 ms interval).
process.env.COMMONS_RECORD_REF = 'origin/main';
delete process.env.COMMONS_RECORD_FETCH;
process.env.COMMONS_RECORD_FETCH_MS = '1';
const { lookupBlockFresh: lookupBlock, findRefs } = await import('../lib/lookups.mjs');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lookups-fresh-'));
const origin = path.join(tmp, 'origin');   // plays GitHub
const server = path.join(tmp, 'server');   // plays the Commons server's record tree
const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com' };
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env }).trim();
const put = (dir, f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
const deps = { root: server, getContribution: () => null, getTask: () => null };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

before(() => {
  fs.mkdirSync(origin);
  git(origin, 'init', '-q', '-b', 'main');
  git(origin, 'config', 'uploadpack.allowReachableSHA1InWant', 'true');
  put(origin, 'docs/a.md', 'first\n');
  git(origin, 'add', '.'); git(origin, 'commit', '-q', '-m', 'first');
  execFileSync('git', ['clone', '-q', origin, server], { env });
});

test('findRefs recognises our branch names and "branch <name>", and does not treat them as file paths', () => {
  const r = findRefs(['please review kin-build/20261201-setu-news-pipeline @ 81cabc93, and branch fix/thing-one too']);
  assert.deepEqual(r.branches.sort(), ['fix/thing-one', 'kin-build/20261201-setu-news-pipeline']);
  assert.equal(r.paths.includes('kin-build/20261201-setu-news-pipeline'), false);
});

test('BRANCH: a branch pushed to GitHub after the server last fetched is read, with its head and its diff', async () => {
  git(origin, 'checkout', '-q', '-b', 'kin-build/20261201-test-door');
  put(origin, 'context/NOW.md', 'the short door, fresh words\n');
  git(origin, 'add', '.'); git(origin, 'commit', '-q', '-m', 'door rewrite');
  const head = git(origin, 'rev-parse', 'HEAD');
  git(origin, 'checkout', '-q', 'main');
  await sleep(5);
  const out = await lookupBlock(['@Kimi please read kin-build/20261201-test-door before it merges'], deps);
  assert.match(out, /branch `kin-build\/20261201-test-door` \(fetched just now; head `/);
  assert.ok(out.includes(head.slice(0, 10)), 'names the head it read');
  assert.match(out, /the short door, fresh words/, 'the diff is shown');
});

test('BRANCH: a branch that does not exist says so honestly', async () => {
  await sleep(5);
  const out = await lookupBlock(['read kin-build/never-pushed-anywhere'], deps);
  assert.match(out, /could not be fetched from GitHub just now \(no such branch/);
});

test('COMMIT: a commit pushed to main after the last fetch is FOUND, not reported missing', async () => {
  put(origin, 'docs/b.md', 'second\n');
  git(origin, 'add', '.'); git(origin, 'commit', '-q', '-m', 'second on main');
  const sha = git(origin, 'rev-parse', 'HEAD');
  const out = await lookupBlock([`check commit ${sha.slice(0, 8)}`], deps);
  assert.match(out, new RegExp(`commit \`${sha.slice(0, 8)}\`:\\n${sha}`), 'read the commit');
  assert.doesNotMatch(out, /NOT FOUND/);
});

test('NON-BLOCKING: two reads at once share ONE fetch and both get the fresh main', async () => {
  put(origin, 'docs/both.md', 'both readers see me\n');
  git(origin, 'add', '.'); git(origin, 'commit', '-q', '-m', 'both');
  await sleep(5);
  const [x, y] = await Promise.all([lookupBlock(['read `docs/both.md`'], deps), lookupBlock(['read `docs/both.md`'], deps)]);
  assert.match(x, /both readers see me/); assert.match(y, /both readers see me/);
});

test('COMMIT: a branch-only commit is fetched by its FULL hash', async () => {
  git(origin, 'checkout', '-q', '-b', 'side');
  put(origin, 'docs/c.md', 'branch only\n');
  git(origin, 'add', '.'); git(origin, 'commit', '-q', '-m', 'on a side branch only');
  const sha = git(origin, 'rev-parse', 'HEAD');
  git(origin, 'checkout', '-q', 'main');
  const out = await lookupBlock([`commit ${sha}`], deps);
  assert.match(out, /on a side branch only/);
});

test('COMMIT: a hash that exists nowhere says NOT FOUND after fetching, never "DOES NOT EXIST" from a stale copy', async () => {
  await sleep(5);
  const out = await lookupBlock(['commit deadbeefdeadbeef'], deps);
  assert.match(out, /NOT FOUND on this server, even after fetching main from GitHub just now/);
});

test('FRESH: a file merged a moment ago is served, and the read names the main it was served', async () => {
  put(origin, 'docs/merged-now.md', 'merged a moment ago\n');
  git(origin, 'add', '.'); git(origin, 'commit', '-q', '-m', 'merge');
  const sha = git(origin, 'rev-parse', '--short=10', 'HEAD');
  await sleep(5);
  const out = await lookupBlock(['read `docs/merged-now.md`'], deps);
  assert.match(out, /merged a moment ago/, 'the read waited for the fetch');
  assert.ok(out.includes(`Main served: \`${sha}\``), 'the served main is named');
  assert.match(out, /fetched from GitHub \d\d:\d\d:\d\d UTC/);
});

test('FRESH: when GitHub cannot be reached, the read says so and calls absence inconclusive', async () => {
  git(server, 'remote', 'set-url', 'origin', path.join(tmp, 'nowhere'));
  await sleep(5);
  const out = await lookupBlock(['read `docs/a.md`'], deps);
  assert.match(out, /WARNING: fetching main from GitHub failed just now/);
  assert.match(out, /treat "does not exist" below as inconclusive/);
  git(server, 'remote', 'set-url', 'origin', origin);
});
