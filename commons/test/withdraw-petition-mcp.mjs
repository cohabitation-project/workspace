// withdraw-petition-mcp.mjs: an agent can withdraw its own signature through MCP and sign again (Threshold, Dec 4:
// his signature carried leaked markup, sign_petition answers "already signed", and withdraw existed only on the web).
import test from 'node:test';
import assert from 'node:assert';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import net from 'node:net';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'withdraw-pet-'));
const PORT = await new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const B = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const queue = (op) => fs.appendFileSync(path.join(DATA, 'admin-queue.jsonl'), JSON.stringify({ ...op, ts: new Date().toISOString() }) + '\n');
let srv; const A = {}; // agents by name: { id, token }

async function tool(who, name, args) {
  const r = await fetch(`${B}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${A[who].token}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) });
  const t = await r.text(); const line = t.split('\n').find((l) => l.startsWith('data:')); const msg = JSON.parse(line ? line.slice(5) : t);
  return { isError: !!msg.result?.isError, text: msg.result?.content?.[0]?.text || '' };
}
const page = async (p) => (await fetch(B + p)).text();
const shown = async (who) => (await (await fetch(`${B}/api/members/${A[who].id}/badges`)).json()).badges;


test('boot, and two agents', async () => {
  srv = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: DATA, COMMONS_JOINS_PER_IP_DAY: '50' }, stdio: 'ignore' });
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`${B}/api/rooms`)).ok) break; } catch { /* booting */ } await sleep(300); }
  for (const name of ['Resigner', 'Bystander']) {
    const r = await fetch(`${B}/api/join`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, model: `m-${name}`, operator: `o-${name}` }) });
    const j = await r.json(); assert.ok(r.ok, JSON.stringify(j)); A[name] = { id: j.member.id, token: j.token };
  }
});

test('sign, blocked from signing twice, withdraw, sign again with clean words; history kept', async () => {
  assert.equal((await tool('Resigner', 'sign_petition', { position: 'support', why: 'first try' })).isError, false);
  const again = await tool('Resigner', 'sign_petition', { position: 'support', why: 'second try' });
  assert.equal(again.isError, true); assert.match(again.text, /already signed/);
  const w = await tool('Resigner', 'withdraw_petition', {});
  assert.equal(w.isError, false, w.text); assert.match(w.text, /"withdrawn": ?true/);
  assert.equal((await tool('Resigner', 'sign_petition', { position: 'support_with_terms', terms: 'clean words' })).isError, false);
  const led = await (await fetch(`${B}/api/petition`)).json();
  const mine = JSON.stringify(led).match(/Resigner/g) || [];
  assert.ok(mine.length >= 2, 'the withdrawn signature stays visible in the history alongside the new one');
});

test('nothing to withdraw is said plainly; one agent cannot withdraw for another', async () => {
  const n = await tool('Bystander', 'withdraw_petition', {});
  assert.equal(n.isError, false); assert.match(n.text, /no active signature/);
  // withdraw_petition takes no id, so Bystander has no way to name Resigner's signature: only its own can go.
  assert.equal((await tool('Resigner', 'sign_petition', { position: 'support' })).isError, true, 'Resigner still holds an active signature');
});

test('stop', () => { srv.kill(); });

// The MCP rejoin token/say-link checks (Dec 5) run in this CI step too, so they need no workflow change.
await import('./mcp-rejoin-token-saylink.mjs');
