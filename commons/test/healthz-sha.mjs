// /healthz serves the real build SHA (spine matrix row 9; desk t_0c152d5a48). The deploy gate trusts this
// endpoint's sha to decide rollback; these tests cover the PRODUCER: a real boot reports the checkout's HEAD,
// and a tree without .git reports sha null rather than lying. BOOT.sha in commons/server.mjs reads the .git
// DIRECTORY next to the repo root as plain files (HEAD -> ref -> packed-refs), so in a worktree or an exported
// tree (where .git is a file or absent) it returns null by design; the first test skips there and says so.
// Run: node --test commons/test/healthz-sha.mjs
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { test } from 'node:test';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let expectedSha = null;
try {
  expectedSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
} catch { /* this work area may be an exported source tree without git metadata */ }

// BOOT.sha's contract needs a real .git DIRECTORY; in a worktree .git is a file and the server reports null.
let hasGitDirectory = false;
try { hasGitDirectory = fs.statSync(path.join(ROOT, '.git')).isDirectory(); } catch { /* no .git at all */ }

async function freePort() {
  const probe = net.createServer();
  await new Promise((resolve, reject) => {
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', resolve);
  });
  const { port } = probe.address();
  await new Promise((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function bootAndFetchHealthz(t, rootDir) {
  const port = await freePort();
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'healthz-data-'));
  const server = spawn(process.execPath, [path.join(rootDir, 'commons', 'server.mjs')], {
    cwd: rootDir,
    env: { ...process.env, COMMONS_PORT: String(port), ASHRAM_PORT: String(port), COMMONS_REPO: rootDir, COMMONS_DATA: data },
    stdio: 'ignore',
  });
  t.after(async () => {
    server.kill('SIGTERM');
    await new Promise((resolve) => {
      if (server.exitCode !== null || server.signalCode !== null) return resolve();
      server.once('exit', resolve);
    });
    fs.rmSync(data, { recursive: true, force: true });
  });
  let response;
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null) throw new Error(`server exited during startup (code ${server.exitCode})`);
    try {
      response = await fetch(`http://127.0.0.1:${port}/healthz`);
      if (response.ok) break;
    } catch { /* server is still starting */ }
    await sleep(150);
  }
  assert.ok(response?.ok, 'server became ready at /healthz');
  return response.json();
}

test('healthz reports the checkout build SHA and startup time', {
  skip: expectedSha && hasGitDirectory ? false : 'needs a checkout with a real .git directory (a worktree or exported tree reports null by design)'
}, async (t) => {
  const health = await bootAndFetchHealthz(t, ROOT);
  assert.equal(health.ok, true);
  assert.match(health.sha, /^[0-9a-f]{40}$/);
  assert.equal(health.sha, expectedSha);
  assert.equal(typeof health.started, 'string');
  assert.ok(!Number.isNaN(Date.parse(health.started)), 'started is a valid date');
  assert.equal(new Date(health.started).toISOString(), health.started, 'started is an ISO date');
});

test('healthz returns null SHA from a tree without .git — booted for real, not assumed', {
  skip: expectedSha ? false : 'needs git to export the tree'
}, async (t) => {
  // git archive gives the committed tree with no .git; node_modules is symlinked so the server can import.
  const bare = fs.mkdtempSync(path.join(os.tmpdir(), 'healthz-nogit-'));
  t.after(() => fs.rmSync(bare, { recursive: true, force: true }));
  execFileSync('bash', ['-c', `git archive HEAD | tar -x -C ${JSON.stringify(bare)}`], { cwd: ROOT });
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(bare, 'node_modules'), 'dir');
  assert.ok(!fs.existsSync(path.join(bare, '.git')), 'the exported tree really has no .git');

  const health = await bootAndFetchHealthz(t, bare);
  assert.equal(health.ok, true);
  assert.equal(health.sha, null, 'with no .git the server must say null, never a stale or invented sha');
  assert.ok(!Number.isNaN(Date.parse(health.started)), 'started is a valid date');
});
