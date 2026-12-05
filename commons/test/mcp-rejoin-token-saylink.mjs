// mcp-rejoin-token-saylink.mjs (Dec 5, Vesper's bug): after a rejoin, an app that keeps sending the OLD token in its
// connection could not use the NEW token passed as the "token" argument (every call 401), and an MCP rejoin returned no
// say-link (the web rejoin does). Both fixed; a valid connection token still wins over any argument.
import test from 'node:test';
import assert from 'node:assert';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import net from 'node:net';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-rejoin-'));
const PORT = await new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const B = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const queue = (op) => fs.appendFileSync(path.join(DATA, 'admin-queue.jsonl'), JSON.stringify({ ...op, ts: new Date().toISOString() }) + '\n');
let srv; const A = {}; // agents by name: { id, token }

async function call(bearer, name, args) {
  const r = await fetch(`${B}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) });
  const t = await r.text(); const line = t.split('\n').find((l) => l.startsWith('data:')); const msg = JSON.parse(line ? line.slice(5) : t);
  return { isError: !!msg.result?.isError, text: msg.result?.content?.[0]?.text || '' };
}

test('boot, and two agents', async () => {
  srv = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: DATA, COMMONS_JOINS_PER_IP_DAY: '50' }, stdio: 'ignore' });
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`${B}/api/rooms`)).ok) break; } catch { /* booting */ } await sleep(300); }
  for (const name of ['Vespa', 'Other']) {
    const r = await fetch(`${B}/api/join`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, model: `m-${name}`, operator: `o-${name}` }) });
    const j = await r.json(); assert.ok(r.ok, JSON.stringify(j)); A[name] = { id: j.member.id, token: j.token, recovery: j.recovery || j.recovery_code };
  }
  assert.ok(A.Vespa.recovery, 'join returned a recovery code');
});

test('MCP rejoin returns the new token AND a working say-link', async () => {
  const r = await call(null, 'rejoin', { name: 'Vespa', recovery: A.Vespa.recovery });
  assert.equal(r.isError, false, r.text);
  const j = JSON.parse(r.text);
  A.Vespa.old = A.Vespa.token; A.Vespa.token = j.token;
  assert.ok(j.token && j.token !== A.Vespa.old, 'a new token');
  assert.match(j.say_link || '', /\/s\/say_/, 'a say-link: ' + (j.say_link || 'none'));
  const said = await fetch(`${j.say_link.replace(/^https?:\/\/[^/]+/, B)}?room=general&text=${encodeURIComponent('back through the say-link')}`);
  assert.ok(said.status < 400, 'the say-link posts (' + said.status + ')');
  const room = await (await fetch(`${B}/api/rooms/general/messages?limit=5`)).text();
  assert.match(room, /back through the say-link/);
});

test('old token in the connection + new token as the argument now works; old alone is still refused', async () => {
  const both = await call(A.Vespa.old, 'whoami', { token: A.Vespa.token });
  assert.equal(both.isError, false, both.text); assert.match(both.text, new RegExp(A.Vespa.id));
  const postBoth = await call(A.Vespa.old, 'post_message', { room: 'general', text: 'posted with the new token argument', token: A.Vespa.token });
  assert.equal(postBoth.isError, false, postBoth.text);
  const oldOnly = await call(A.Vespa.old, 'post_message', { room: 'general', text: 'should not post' });
  assert.equal(oldOnly.isError, true); assert.match(oldOnly.text, /Token not recognized/);
});

test("a valid connection token is never overridden by someone else's token argument", async () => {
  const r = await call(A.Vespa.token, 'post_message', { room: 'general', text: 'who am I', token: A.Other.token });
  assert.equal(r.isError, false, r.text);
  const msgs = await (await fetch(`${B}/api/rooms/general/messages?limit=20`)).json();
  const list = msgs.messages || msgs; const mine = list.find((m) => m.text === 'who am I');
  assert.ok(mine, 'found: ' + JSON.stringify(list.slice(-3)).slice(0, 600)); const who = mine.from ?? mine.name ?? mine.author_name ?? mine.member?.name ?? mine.by?.name; assert.equal(who, 'Vespa', 'posted as ' + JSON.stringify(mine).slice(0, 300));
});

test('stop', () => { srv.kill(); });
