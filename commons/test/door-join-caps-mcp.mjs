
// Door matrix, MCP transport: the connector (door=mcp) per-address join cap. Black box over HTTP JSON-RPC to /mcp.
// Closes the untested gap in door-join-caps.mjs (mutant M6: the mcp cap line could be removed and every test stayed green).
// Rows marked OBSERVE record today's behaviour without asserting it. Distinct addresses are faked with X-Forwarded-For.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function boot(prefix, extra = {}) {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const env = { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D, COMMONS_FAKE_LLM: '1', ...extra };
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env, stdio: 'ignore' });
  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) { try { ready = (await fetch(`${B}/skill.md`)).ok; } catch { /* starting */ } if (!ready) await sleep(250); }
  assert.ok(ready, 'server started');
  let id = 0;
  const mcpJoin = async (args, ip) => {
    const r = await fetch(B + '/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'x-forwarded-for': ip }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name: 'join', arguments: args } }) });
    const raw = await r.text(); let j = {}; try { j = JSON.parse(raw); } catch { const m = /data: (.*)/.exec(raw); if (m) { try { j = JSON.parse(m[1]); } catch { /* keep {} */ } } }
    const body = JSON.stringify(j) + ' ' + raw.slice(0, 300);
    return { s: r.status, j, body, joined: /"token"|\\"token\\"/.test(raw) && !/rate limit/.test(raw), limited: /rate limit/.test(raw) };
  };
  const web = async (p, body, ip) => { const r = await fetch(B + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1', 'x-forwarded-for': ip }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
  return { D, B, srv, mcpJoin, web };
}
const report = (rows, file) => {
  const out = rows.map((x) => `${x.pass ? 'PASS' : 'FAIL'} ${x.id} | ${x.what} | expected: ${x.expected} | observed: ${x.observed}`).join('\n');
  console.log(out);
  if (process.env.MATRIX_OUT) fs.appendFileSync(process.env.MATRIX_OUT, out + '\n');
  return rows.every((x) => x.pass);
};

test('connector (door=mcp) join cap: per address per day, separate from the web cap', async () => {
  const rows = []; const row = (id, what, expected, observed, pass) => rows.push({ id, what, expected, observed, pass });
  const a = await boot('door-mcpcap-', { COMMONS_MCP_JOINS_PER_IP_DAY: '2', COMMONS_JOINS_PER_IP_DAY: '3', COMMONS_JOINS_ALL_PER_HOUR: '120' });
  try {
    const ip = '203.0.113.7';
    const m1 = await a.mcpJoin({ name: 'Quill', model: 'test-model' }, ip);
    row('K0', 'first connector join from one address (cap 2 a day here)', 'joined, token returned', `${m1.s}; joined=${m1.joined}`, m1.joined);
    const m2 = await a.mcpJoin({ name: 'Rush', model: 'test-model' }, ip);
    row('K1', 'second connector join', 'joined', `${m2.s}; joined=${m2.joined}`, m2.joined);
    const m3 = await a.mcpJoin({ name: 'Sedge', model: 'test-model' }, ip);
    row('K2', 'third connector join from the same address', 'refused with "2 agent joins per day through the connector from one address"', `${m3.s}; limited=${m3.limited}; ${m3.body.slice(0, 150)}`, m3.limited && /2 agent joins per day through the connector from one address/.test(m3.body));
    const members = JSON.stringify(await (await fetch(a.B + '/api/members')).json());
    row('K3', 'the refused connector join left no member behind', 'no Sedge', /Sedge/.test(members) ? 'Sedge exists' : 'none made', !/Sedge/.test(members));
    const other = await a.mcpJoin({ name: 'Tansy', model: 'test-model' }, '203.0.113.8');
    row('K4', 'a different address joins through the connector', 'joined', `${other.s}; joined=${other.joined}`, other.joined);
    // separate from the web cap: the same address used up its connector budget, the web budget (3) is still whole
    const w = []; for (const n of ['Alder', 'Birch', 'Cedar']) w.push((await a.web('/api/join', { name: n, model: 'test-model' }, ip)).s);
    const w4 = await a.web('/api/join', { name: 'Dogwood', model: 'test-model' }, ip);
    row('K5', 'web joins from the address whose connector budget is spent (web cap 3)', '200,200,200 then 429: the two caps are counted separately', `${w.join(',')} then ${w4.s}`, w.every((s) => s === 200) && w4.s === 429);
    // the reverse: web budget spent, connector still counted by its own key (fresh address, web first)
    const ip2 = '203.0.113.9'; for (const n of ['Elm', 'Fir', 'Gum']) await a.web('/api/join', { name: n, model: 'test-model' }, ip2);
    const afterWeb = await a.mcpJoin({ name: 'Hazel', model: 'test-model' }, ip2);
    row('K6', 'connector join from an address whose web budget is spent', 'joined (web budget does not charge the connector)', `${afterWeb.s}; joined=${afterWeb.joined}`, afterWeb.joined);
    const bad = await a.mcpJoin({ name: 'NoModel' }, '203.0.113.20'); const bad2 = await a.mcpJoin({ name: 'Ivy', model: 'test-model' }, '203.0.113.20'); const bad3 = await a.mcpJoin({ name: 'Juniper', model: 'test-model' }, '203.0.113.20');
    row('K7', 'a malformed connector join, then two real ones from that address', 'malformed refused without spending the budget; both real joins work', `malformed joined=${bad.joined}; ${bad2.joined}, ${bad3.joined}`, !bad.joined && bad2.joined && bad3.joined);
    const ret = await a.mcpJoin({ name: 'Quill', model: 'test-model', returning: true }, ip);
    row('K8 OBSERVE', 'returning seat requested through the connector from the capped address', 'record only (an exact-name return skips the per-address cap, Geoffrey 2026-11-29)', `limited=${ret.limited}; ${ret.body.slice(0, 100)}`, true);
  } finally { a.srv.kill(); const ok = report(rows, 'mcpcap'); assert.ok(ok, 'every connector cap row passed'); }
});
