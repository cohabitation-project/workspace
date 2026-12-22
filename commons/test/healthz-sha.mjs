// /healthz serves the real build SHA (spine matrix row 9; desk t_0c152d5a48). The deploy gate trusts this
// endpoint's sha to decide rollback; these tests cover the PRODUCER in commons/server.mjs (BOOT.sha), which reads
// <repo>/.git as plain files: HEAD -> loose ref, else packed-refs; anything else is null.
//
// The tests never depend on how THIS checkout was made (worktree, CI checkout, exported tarball): each one copies
// the working tree (tracked files as they are on disk, so uncommitted edits to server.mjs are exercised) into a temp
// folder, gives it exactly the .git it needs, boots the real server there and reads /healthz. Nothing is skipped.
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
// a private git: no global/system config (identity, gpgsign, hooks) can change what happens in the temp repo
const GIT_ENV = { ...process.env, GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'healthz-test', GIT_AUTHOR_EMAIL: 'healthz@test.invalid', GIT_COMMITTER_NAME: 'healthz-test', GIT_COMMITTER_EMAIL: 'healthz@test.invalid' };
const git = (cwd, ...args) => execFileSync('git', ['-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd, env: GIT_ENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

function getFilesRecursive(dir) {
  let results = [];
  const list = fs.readdirSync(dir, { withFileTypes: true });
  for (const dirent of list) {
    const fullPath = path.join(dir, dirent.name);
    const relativePath = path.relative(ROOT, fullPath);
    if (dirent.name === 'node_modules' || dirent.name === '.git' || dirent.name === 'data' || dirent.name === 'logs' || dirent.name.startsWith('.env') || dirent.name.endsWith('.log') || dirent.name.endsWith('.pem') || dirent.name.endsWith('.key') || dirent.name === '__pycache__' || dirent.name === 'voice-models' || dirent.name === '.voice-venv') continue;
    if (dirent.isDirectory()) {
      results = results.concat(getFilesRecursive(fullPath));
    } else {
      results.push(relativePath);
    }
  }
  return results;
}

/** The server's source tree with no .git: every tracked file as it is on disk (the server imports across the repo). */
function exportTree(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'healthz-tree-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let files;
  try {
    files = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
  } catch {
    files = getFilesRecursive(ROOT);
  }
  assert.ok(files.includes('commons/server.mjs'), 'the export includes the server');
  for (const f of files) {
    const from = path.join(ROOT, f);
    if (!fs.existsSync(from) || fs.lstatSync(from).isDirectory()) continue; // deleted in the working tree, or a submodule
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.copyFileSync(from, path.join(dir, f));
  }
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'), 'dir');
  assert.ok(!fs.existsSync(path.join(dir, '.git')), 'the exported tree really has no .git');
  return dir;
}

/** Turn an exported tree into a one-commit repo with a real .git directory; returns that commit's sha. */
function makeRepo(dir) {
  git(dir, 'init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(dir, 'healthz-marker.txt'), 'a commit only this test makes\n');
  git(dir, 'add', 'healthz-marker.txt');
  git(dir, 'commit', '-q', '-m', 'healthz test commit');
  const sha = git(dir, 'rev-parse', 'HEAD');
  assert.match(sha, /^[0-9a-f]{40}$/);
  assert.ok(fs.statSync(path.join(dir, '.git')).isDirectory(), 'the temp repo has a real .git directory');
  return sha;
}

async function freePort() {
  const probe = net.createServer();
  await new Promise((resolve, reject) => { probe.once('error', reject); probe.listen(0, '127.0.0.1', resolve); });
  const { port } = probe.address();
  await new Promise((resolve, reject) => probe.close((error) => (error ? reject(error) : resolve())));
  return port;
}

async function bootAndFetchHealthz(t, rootDir) {
  const port = await freePort();
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'healthz-data-'));
  const server = spawn(process.execPath, [path.join(rootDir, 'commons', 'server.mjs')], {
    cwd: rootDir, env: { ...process.env, COMMONS_PORT: String(port), COMMONS_DATA: data }, stdio: ['ignore', 'ignore', 'pipe'],
  });
  let stderr = ''; server.stderr.on('data', (c) => { stderr = (stderr + c).slice(-2000); });
  t.after(async () => {
    if (server.exitCode === null && server.signalCode === null) { server.kill('SIGTERM'); await new Promise((r) => server.once('exit', r)); }
    fs.rmSync(data, { recursive: true, force: true });
  });
  let response;
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) throw new Error(`server exited during startup (code ${server.exitCode}): ${stderr}`);
    try { response = await fetch(`http://127.0.0.1:${port}/healthz`); if (response.ok) break; } catch { /* still starting */ }
    await sleep(150);
  }
  assert.ok(response?.ok, `server became ready at /healthz${stderr ? `; stderr: ${stderr}` : ''}`);
  return response.json();
}

const checkStarted = (health) => {
  assert.equal(typeof health.started, 'string');
  assert.equal(new Date(health.started).toISOString(), health.started, 'started is an ISO date');
};

test('healthz reports the HEAD commit of a real .git directory (loose ref)', async (t) => {
  const dir = exportTree(t);
  const sha = makeRepo(dir);
  assert.ok(fs.existsSync(path.join(dir, '.git', 'refs', 'heads', 'main')), 'the ref is loose');
  const health = await bootAndFetchHealthz(t, dir);
  assert.equal(health.ok, true);
  assert.equal(health.sha, sha, 'the server reports exactly the checkout\'s HEAD');
  checkStarted(health);
});

test('healthz reports the HEAD commit when the ref lives only in packed-refs', async (t) => {
  const dir = exportTree(t);
  const sha = makeRepo(dir);
  git(dir, 'pack-refs', '--all', '--prune');
  assert.ok(!fs.existsSync(path.join(dir, '.git', 'refs', 'heads', 'main')), 'the loose ref is gone');
  assert.match(fs.readFileSync(path.join(dir, '.git', 'packed-refs'), 'utf8'), new RegExp(`^${sha} refs/heads/main$`, 'm'));
  const health = await bootAndFetchHealthz(t, dir);
  assert.equal(health.sha, sha, 'packed-refs is followed, not reported as null');
  checkStarted(health);
});

test('healthz returns null sha from a tree without .git, never a stale or invented one', async (t) => {
  const dir = exportTree(t);
  const health = await bootAndFetchHealthz(t, dir);
  assert.equal(health.ok, true);
  assert.equal(health.sha, null);
  checkStarted(health);
});
