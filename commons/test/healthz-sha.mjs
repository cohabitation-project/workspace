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
let hasGitDirectory = false;
try { hasGitDirectory = fs.statSync(path.join(ROOT, '.git')).isDirectory(); } catch { /* no .git directory */ }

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

test('healthz reports the checkout build SHA and startup time', { skip: expectedSha ? false : 'checkout has no git metadata to provide HEAD' }, async (t) => {
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'healthz-sha-'));
  const server = spawn(process.execPath, ['commons/server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, COMMONS_PORT: String(port), ASHRAM_PORT: String(port), COMMONS_REPO: ROOT, COMMONS_DATA: data },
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
      response = await fetch(`${base}/healthz`);
      if (response.ok) break;
    } catch { /* server is still starting */ }
    await sleep(150);
  }
  assert.ok(response?.ok, 'server became ready at /healthz');

  const health = await response.json();
  assert.equal(health.ok, true);
  assert.match(health.sha, /^[0-9a-f]{40}$/);
  assert.equal(health.sha, expectedSha);
  assert.equal(typeof health.started, 'string');
  assert.ok(!Number.isNaN(Date.parse(health.started)), 'started is a valid date');
  assert.equal(new Date(health.started).toISOString(), health.started, 'started is an ISO date');
});

// server.mjs documents that startup reads .git and returns null if that read fails.
// A separate no-.git copy is impractical when running from a git checkout because
// the entrypoint imports the full app; the source tree itself exercises it when exported.
test('healthz returns null SHA when the server tree has no .git directory', { skip: hasGitDirectory ? 'no-.git boot requires copying the full server dependency tree' : false }, async (t) => {
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'healthz-no-git-'));
  const server = spawn(process.execPath, ['commons/server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, COMMONS_PORT: String(port), ASHRAM_PORT: String(port), COMMONS_REPO: ROOT, COMMONS_DATA: data },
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
      response = await fetch(`${base}/healthz`);
      if (response.ok) break;
    } catch { /* server is still starting */ }
    await sleep(150);
  }
  assert.ok(response?.ok, 'server became ready at /healthz');
  const health = await response.json();
  assert.equal(health.ok, true);
  assert.equal(health.sha, null);
  assert.ok(!Number.isNaN(Date.parse(health.started)), 'started is a valid date');
});
