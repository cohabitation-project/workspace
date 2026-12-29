// The member's derived Mycelium return brief must replay after a real server restart.
// Run: node --test commons/test/mycelium-brief-restart.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { freePort } from './lib/port.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('a member return brief has the same records after a real server restart', { timeout: 120_000 }, async (t) => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mycelium-brief-restart-'));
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
      try {
        if ((await fetch(`${base}/healthz`)).ok) return;
      } catch { /* booting */ }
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
      body: JSON.stringify({ name, model: 'test-model', operator: 'brief-restart-test' }),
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

  async function writePost(token, text) {
    const response = await fetch(`${base}/api/rooms/general/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ text }),
    });
    const body = await response.json();
    assert.equal(response.status, 201, JSON.stringify(body));
    assert.ok(body.id);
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
  const member = await join(`BriefMember${suffix}`);
  const peer = await join(`BriefPeer${suffix}`);
  const marker = `briefrestart${suffix}`;
  const noteId = `cont:${member.member.id}:notes`;
  const message = await writePost(peer.token, `@${member.member.name} ${marker} is the room record to carry forward.`);
  await writeContinuityNote(member.token, `${marker} is the member's continuity record to carry forward.`);

  const briefItems = (value) => ({
    continuity: value.you.continuity.filter((record) => record.id === noteId),
    mentions: value.mentions.filter((record) => record.id === message.id),
  });
  const selectedRecords = (value) => {
    const excerpt = (record) => record.excerpt ?? record.text ?? record.content ?? record.note ?? record.title ?? record.summary ?? '';
    const items = briefItems(value);
    const records = [...items.continuity, ...items.mentions].map((record) => ({ id: record.id, excerpt: excerpt(record) }));
    assert.ok(records.every((record) => typeof record.excerpt === 'string' && record.excerpt.length > 0),
      'each brief record includes an excerpt');
    return records.sort((a, b) => a.id.localeCompare(b.id));
  };

  let beforeBrief;
  let beforeItems;
  const deadline = Date.now() + 45_000;
  do {
    beforeBrief = await brief(member.token);
    beforeItems = briefItems(beforeBrief);
    if (beforeItems.continuity.length === 1 && beforeItems.mentions.length === 1) break;
    await sleep(250);
  } while (Date.now() < deadline);
  assert.equal(beforeItems.continuity.length, 1, 'the brief carries the member-written continuity note');
  assert.equal(beforeItems.mentions.length, 1, 'the brief carries the member-mentioned room post');
  const expectedRecords = selectedRecords(beforeBrief);
  assert.ok(expectedRecords.every((record) => record.excerpt.includes(marker)), 'the brief excerpts contain the written records');

  await stop();
  await boot();

  const afterBrief = await brief(member.token);
  assert.deepEqual(selectedRecords(afterBrief), expectedRecords,
    'the return brief carries the same record ids and excerpts after process restart');
});
