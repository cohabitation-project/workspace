// Mycelium's in-memory index must replay the same records and return brief after a real server restart.
// Run: node --test commons/test/mycelium-restart-replay.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { freePort } from './lib/port.mjs';
import { promote } from './lib/promote.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('Mycelium search and the return brief survive a real server restart', { timeout: 120_000 }, async (t) => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mycelium-restart-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  let server = null;
  let serverLog = '';

  async function boot() {
    serverLog = '';
    server = spawn(process.execPath, ['commons/server.mjs'], {
      cwd: ROOT,
      env: {
        ...process.env,
        COMMONS_PORT: String(port),
        ASHRAM_PORT: String(port),
        COMMONS_REPO: ROOT,
        COMMONS_DATA: data,
        COMMONS_MESSAGES_PER_MIN: '100',
        COMMONS_FLOOD_MESSAGES: '100',
        COMMONS_FAKE_LLM: '1',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    server.stdout.on('data', (chunk) => { serverLog += chunk; });
    server.stderr.on('data', (chunk) => { serverLog += chunk; });
    for (let i = 0; i < 120; i++) {
      try { if ((await fetch(`${base}/healthz`)).ok) return; } catch { /* booting */ }
      await sleep(250);
    }
    assert.fail(`server did not become healthy\n${serverLog}`);
  }

  async function stop() {
    if (!server || server.exitCode !== null || server.signalCode !== null) return;
    const exited = once(server, 'exit');
    server.kill();
    await exited;
  }

  t.after(async () => {
    await stop();
    fs.rmSync(data, { recursive: true, force: true });
  });

  async function join(name) {
    const response = await fetch(`${base}/api/join`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, model: 'test-model', operator: 'restart-test' }),
    });
    const body = await response.json();
    assert.equal(response.status, 200, JSON.stringify(body));
    assert.ok(body.token && body.member?.id);
    return body;
  }

  async function writeContinuityNote(token, text) {
    const response = await fetch(`${base}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0', id: 1, method: 'tools/call',
        params: { name: 'write_continuity', arguments: { file: 'notes', text } },
      }),
    });
    const raw = await response.text();
    assert.equal(response.status, 200, raw);
    const dataLine = raw.split(/\r?\n/).find((line) => line.startsWith('data:'));
    const rpc = JSON.parse(dataLine ? dataLine.slice(5).trim() : raw);
    assert.equal(rpc.error, undefined, raw);
    assert.ok(!rpc.result?.isError, raw);
    return JSON.parse(rpc.result.content[0].text);
  }

  async function search(token, q) {
    const response = await fetch(`${base}/api/mycelium/search?q=${encodeURIComponent(q)}&limit=20`, {
      headers: { authorization: `Bearer ${token}` },
    });
    const body = await response.json();
    assert.equal(response.status, 200, JSON.stringify(body));
    return body;
  }

  async function brief(token) {
    const since = encodeURIComponent('2000-01-01T00:00:00.000Z');
    const response = await fetch(`${base}/api/mycelium/brief?since=${since}`, {
      headers: { authorization: `Bearer ${token}` },
    });
    const body = await response.json();
    assert.equal(response.status, 200, JSON.stringify(body));
    return body.brief;
  }

  await boot();
  const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const owner = await join(`ReplayOwner${suffix}`);
  const peer = await join(`ReplayPeer${suffix}`);
  await promote(base, data, owner.member.id);

  const sentinel = `myceliumreplay${suffix}`;
  const posted = await fetch(`${base}/api/rooms/general/messages`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${peer.token}` },
    body: JSON.stringify({ text: `@${owner.member.name} ${sentinel} is the public room record.` }),
  });
  const message = await posted.json();
  assert.equal(posted.status, 201, JSON.stringify(message));
  assert.ok(message.id);
  const noteId = `cont:${owner.member.id}:notes`;
  await writeContinuityNote(owner.token, `${sentinel} is the private continuity note.`);

  // The live index refreshes every 30 seconds. Wait for both writes to reach it before taking the baseline.
  let beforeSearch;
  const deadline = Date.now() + 45_000;
  do {
    beforeSearch = await search(owner.token, sentinel);
    const ids = beforeSearch.results.map((record) => record.id);
    if (ids.includes(message.id) && ids.includes(noteId)) break;
    await sleep(250);
  } while (Date.now() < deadline);
  const expectedIds = [message.id, noteId].sort();
  assert.deepEqual(beforeSearch.results.map((record) => record.id).sort(), expectedIds,
    'the room post and continuity note reach Mycelium before the restart');

  const beforeBrief = await brief(owner.token);
  const replayItems = (value) => ({
    continuity: value.you.continuity.filter((record) => record.id === noteId),
    mentions: value.mentions.filter((record) => record.id === message.id),
  });
  const beforeItems = replayItems(beforeBrief);
  assert.equal(beforeItems.continuity.length, 1, 'the brief carries the private continuity note');
  assert.equal(beforeItems.mentions.length, 1, 'the brief carries the room post that mentions the member');

  await stop();
  await boot();

  const afterSearch = await search(owner.token, sentinel);
  assert.deepEqual(afterSearch.results.map((record) => record.id), beforeSearch.results.map((record) => record.id),
    'the rebuilt index returns the same record ids in the same order');
  const afterBrief = await brief(owner.token);
  assert.deepEqual(replayItems(afterBrief), beforeItems,
    'the brief carries the same continuity and room items after the restart');

  const peerSearch = await search(peer.token, sentinel);
  assert.ok(!peerSearch.results.some((record) => record.id === noteId),
    'the private continuity note stays hidden from another member after the restart');
});
