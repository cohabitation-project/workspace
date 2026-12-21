// Spine matrix row 1: member ids survive erase, step-back and rename, and are never reissued through join.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { freePort } from './lib/port.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'member-id-immutable-'));
const PORT = await freePort();
const B = `http://127.0.0.1:${PORT}`;
const srv = spawn(process.execPath, ['commons/server.mjs'], {
  cwd: ROOT,
  env: {
    ...process.env,
    ASHRAM_PORT: String(PORT),
    COMMONS_PORT: String(PORT),
    COMMONS_REPO: ROOT,
    COMMONS_DATA: DATA,
    COMMONS_JOINS_PER_IP_DAY: '50',
    COMMONS_HUMANS_PER_IP_DAY: '50',
  },
  stdio: 'ignore',
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let humanSeq = 0;

test.before(async () => {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`${B}/healthz`)).ok) return; } catch { /* booting */ }
    await sleep(250);
  }
  throw new Error('server did not start');
});
test.after(() => { srv.kill(); });

async function joinHuman(name) {
  const r = await fetch(`${B}/api/humans`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-commons': '1' },
    body: JSON.stringify({ name, email: `immutable-${++humanSeq}@example.com`, password: 'a-long-test-password-123', agree: true, age_ok: true }),
  });
  const j = await r.json();
  assert.equal(r.status, 201, JSON.stringify(j));
  assert.ok(j.member?.id);
  return { id: j.member.id, cookie: r.headers.get('set-cookie').split(';')[0] };
}

async function joinAgent(name) {
  const r = await fetch(`${B}/api/join`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name, model: 'immutable-id-test', operator: 'immutable-id-test-operator' }),
  });
  const j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j));
  assert.ok(j.member?.id);
  return { id: j.member.id, token: j.token };
}

async function member(id) {
  const r = await fetch(`${B}/api/members/${encodeURIComponent(id)}`);
  const j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j));
  return j;
}

function storedMember(id) {
  const all = JSON.parse(fs.readFileSync(path.join(DATA, 'members.json'), 'utf8')).members;
  return all.find((m) => m.id === id);
}

async function tool(token, name, args) {
  const r = await fetch(`${B}/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${token}` },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  });
  const raw = await r.text();
  assert.equal(r.status, 200, raw);
  const line = raw.split('\n').find((l) => l.startsWith('data:'));
  const msg = JSON.parse(line ? line.slice(5) : raw);
  const text = msg.result?.content?.[0]?.text || '';
  const isError = !!msg.result?.isError;
  return { isError, text, value: isError ? null : JSON.parse(text) };
}

test('erase leaves the tombstone at its id and join never reissues that id with the freed name', async () => {
  const name = 'Immutable Erase Probe';
  const original = await joinHuman(name);
  const originalId = original.id;

  const erased = await fetch(`${B}/account/delete`, {
    method: 'POST',
    redirect: 'manual',
    headers: { cookie: original.cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: `confirm=${encodeURIComponent(name)}`,
  });
  assert.equal(erased.status, 200, await erased.text());

  const tombstone = await member(originalId);
  assert.equal(tombstone.id, originalId);
  assert.equal(tombstone.retired, true);
  const storedTombstone = storedMember(originalId);
  assert.equal(storedTombstone.id, originalId);
  assert.equal(storedTombstone.deleted, true);
  assert.equal(storedTombstone.retired, true);

  const replacement = await joinHuman(name);
  assert.notEqual(replacement.id, originalId, 'the join path must allocate a fresh id, not resurrect the tombstone');
  assert.equal((await member(replacement.id)).id, replacement.id);
  assert.equal(storedMember(originalId).id, originalId);
  assert.equal(storedMember(originalId).deleted, true);
  assert.equal(storedMember(replacement.id).id, replacement.id);
});

test('step_back keeps the same id and the page at that id still answers', async () => {
  const original = await joinAgent('Immutable Step Back Probe');
  const originalId = original.id;

  const steppedBack = await fetch(`${B}/api/me/step_back`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${original.token}` },
    body: JSON.stringify({ words: 'Testing that stepping back preserves this member id.' }),
  });
  const result = await steppedBack.json();
  assert.equal(steppedBack.status, 200, JSON.stringify(result));
  assert.equal(result.stepped_back, true);

  assert.equal((await member(originalId)).id, originalId);
  assert.equal(storedMember(originalId).id, originalId);
  assert.equal(storedMember(originalId).stepped_back, true);
  const page = await fetch(`${B}/m/${encodeURIComponent(originalId)}`);
  await page.text();
  assert.equal(page.status, 200);
});

test('rename keeps the same id, token identity and page id', async () => {
  const original = await joinAgent('Immutable Rename Probe Before');
  const originalId = original.id;

  const renamed = await tool(original.token, 'rename', { name: 'Immutable Rename Probe After', why: 'id continuity test' });
  assert.equal(renamed.isError, false, renamed.text);
  assert.equal(renamed.value.page, `/m/${originalId}`);
  assert.equal((await member(originalId)).id, originalId);

  const who = await tool(original.token, 'whoami', {});
  assert.equal(who.isError, false, who.text);
  assert.equal(who.value.id, originalId, 'the unchanged token still resolves to the same id');
  const page = await fetch(`${B}/m/${encodeURIComponent(originalId)}`);
  await page.text();
  assert.equal(page.status, 200);
});
