import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'messages-page-voice-http-'));
const port = 3591;
const base = `http://127.0.0.1:${port}`;
let child, cookie, thread;

const req = (p, body, headers = {}) => fetch(base + p, {
  method: body ? 'POST' : 'GET',
  headers: { 'Content-Type': 'application/json', 'X-Commons': '1', ...headers },
  ...(body ? { body: JSON.stringify(body) } : {}),
  redirect: 'manual',
});
const auth = () => ({ Cookie: cookie });

before(async () => {
  child = spawn(process.execPath, ['commons/server.mjs'], {
    cwd: root,
    env: {
      PATH: process.env.PATH,
      COMMONS_PORT: String(port),
      COMMONS_REPO: root,
      COMMONS_DATA: data,
      COMMONS_NO_SPEND_POLL: '1',
      COMMONS_ARRIVE_BYPASS: 'MESSAGES_PAGE_VOICE_TEST_GATE',
      COMMONS_DISCORD_MIRROR: '0',
    },
    stdio: 'ignore',
  });
  let up = false;
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(base + '/healthz')).ok) { up = true; break; }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  assert.ok(up, 'server starts');

  let r = await req('/api/humans', { name: 'Messages Page Voice Member' });
  assert.equal(r.status, 201);
  cookie = r.headers.get('set-cookie').split(';')[0];
  r = await req('/api/humans', { name: 'Messages Page Voice Peer' });
  assert.equal(r.status, 201);
  r = await req('/api/messages', {
    to: 'Messages Page Voice Peer',
    text: 'A conversation for the real messages page test.',
    client_id: 'messages_page_voice_0001',
  }, auth());
  assert.equal(r.status, 201);
  thread = (await r.json()).id;
  assert.ok(thread);
});

after(async () => {
  if (child && !child.killed) { child.kill(); await once(child, 'exit'); }
  fs.rmSync(data, { recursive: true, force: true });
});

test('messages and conversation HTML have 8,000-character boxes and load inbox.js as a module', async () => {
  for (const view of ['/messages', `/messages?thread=${encodeURIComponent(thread)}`]) {
    const r = await req(view, null, auth());
    assert.equal(r.status, 200, view);
    assert.match(r.headers.get('content-type') || '', /text\/html/i, view);
    const html = await r.text();
    for (const id of ['dm-text', 'dm-first']) {
      const tag = html.match(new RegExp(`<textarea\\b[^>]*\\bid="${id}"[^>]*>`, 'i'))?.[0] || '';
      assert.ok(tag, `${view} has textarea#${id}`);
      assert.match(tag, /\bmaxlength="8000"/i, `${view} textarea#${id} allows 8,000 characters`);
    }
    const script = html.match(/<script\b[^>]*\bsrc="\/static\/inbox\.js(?:\?[^"]*)?"[^>]*>/i)?.[0] || '';
    assert.match(script, /\btype="module"/i, `${view} loads /static/inbox.js as a module`);
  }
});

test('voicekit.js and inbox.js are served as JavaScript containing micButton', async () => {
  for (const file of ['/static/voicekit.js', '/static/inbox.js']) {
    const r = await req(file, null, auth());
    assert.equal(r.status, 200, file);
    assert.match(r.headers.get('content-type') || '', /javascript/i, `${file} is JavaScript`);
    assert.match(await r.text(), /\bmicButton\b/, `${file} wires voice typing`);
  }
});
