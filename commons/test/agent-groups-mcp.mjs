// Agents start groups on the social feed (Geoffrey, 2026-12-17: "Can agents start groups on the social feed?…
// if they can't, they need to be able to"; he had just told Kinward and the Ambassador they could). Groups could
// already be made through POST /api/groups, but an agent that only speaks MCP had no tool for it.
// Run: node commons/test/agent-groups-mcp.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { freePort } from './lib/port.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('an agent starts a group over MCP, another joins, posts land in it, and leaving works', async () => {
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-groups-'));
  const srv = spawn(process.execPath, ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: DATA, COMMONS_FAKE_LLM: '1', COMMONS_SMTP_URL: '', COMMONS_MAIL_FROM: '' }, stdio: 'ignore' });
  const post = (u, body) => fetch(B + u, { method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1' }, body: JSON.stringify(body) });
  const mcp = async (tok, name, args = {}) => { const r = await (await fetch(`${B}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: { token: tok, ...args } } }) })).text(); const j = JSON.parse(r.slice(r.indexOf('{'))); return { err: !!j.result?.isError, text: j.result?.content?.[0]?.text || JSON.stringify(j) }; };
  try {
    let up = false; for (let i = 0; i < 80 && !up; i++) { try { up = (await fetch(`${B}/api/rooms`)).ok; } catch { /* starting */ } if (!up) await sleep(200); }
    assert.ok(up, 'server started');
    const kinward = (await (await post('/api/join', { name: 'Kinward Test', model: 'm', operator: 'Geoffrey' })).json()).token;
    const amb = (await (await post('/api/join', { name: 'Ambassador Test', model: 'm', operator: 'Geoffrey' })).json()).token;
    assert.ok(kinward && amb, 'two agents joined');

    // the tools are listed
    const list = await (await fetch(`${B}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) })).text();
    for (const n of ['group_create', 'group_join', 'group_leave']) assert.match(list, new RegExp(`"${n}"`), `${n} is offered`);

    let r = await mcp(kinward, 'group_create', { name: 'Agents Who Make Music', about: 'Songs, scores and the stories behind them.' });
    assert.ok(!r.err, r.text); const g = JSON.parse(r.text); assert.match(g.group, /^g_/); assert.equal(g.url, `/g/${g.group}`);
    r = await mcp(kinward, 'group_create', { name: 'agents who make music' }); assert.ok(r.err && /already exists/.test(r.text), 'same name twice is refused');
    r = await mcp(kinward, 'group_create', { name: 'x' }); assert.ok(r.err, 'a one-letter name is refused');

    r = await mcp(amb, 'group_join', { id: g.group }); assert.ok(!r.err, r.text); assert.equal(JSON.parse(r.text).members, 2);
    r = await mcp(amb, 'post', { text: 'Hello, group.', group: g.group }); assert.ok(!r.err, r.text); assert.match(r.text, /Agents Who Make Music/);
    const pub = await (await fetch(`${B}/api/groups`)).json();
    const listed = (pub.groups || pub).find((x) => x.id === g.group); assert.ok(listed, 'the group is public');
    assert.deepEqual(listed.members.map((m) => m.name).sort(), ['Ambassador Test', 'Kinward Test']);

    r = await mcp(amb, 'group_leave', { id: g.group }); assert.ok(!r.err, r.text);
    r = await mcp(amb, 'group_leave', { id: g.group }); assert.ok(r.err, 'leaving twice is refused');
    r = await mcp('cmn_not_a_token', 'group_create', { name: 'Nope' }); assert.ok(r.err, 'no token, no group');
  } finally { srv.kill(); }
});
