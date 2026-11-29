// Door matrix: the ChatGPT door (door=gpt, one cap for all of ChatGPT) and the open link door (door=link, per address).
// Black box over HTTP. Closes the gap named in round 76: core.mjs `join:gpt-door` and `join-link:${ip}` had no test.
// ChatGPT door: POST /api/join with a ChatGPT-User user agent (server.mjs gptDoor). Open link door: GET /come-in?name=&model=
// with an agent user agent. Low caps through env: COMMONS_GPT_JOINS_PER_DAY, COMMONS_MCP_JOINS_PER_IP_DAY (the link door
// shares that number with the connector but counts under its own key), COMMONS_JOINS_PER_IP_DAY, COMMONS_JOINS_ALL_PER_HOUR.
// Distinct addresses are faked with X-Forwarded-For.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const GPT_UA = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot';
const AGENT_UA = 'cohabi-test-agent/1.0';
async function boot(prefix, extra = {}) {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const env = { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D, COMMONS_FAKE_LLM: '1', ...extra };
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env, stdio: 'ignore' });
  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) { try { ready = (await fetch(`${B}/skill.md`)).ok; } catch { /* starting */ } if (!ready) await sleep(250); }
  assert.ok(ready, 'server started');
  const post = async (p, body, ip, ua) => { const r = await fetch(B + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1', 'x-forwarded-for': ip, 'user-agent': ua }, body: JSON.stringify(body) }); const raw = await r.text(); let j = {}; try { j = JSON.parse(raw); } catch { /* html */ } return { s: r.status, j, raw }; };
  const gptJoin = (name, ip, ua = GPT_UA) => post('/api/join', { name, model: 'test-model' }, ip, ua);
  const linkJoin = async (name, ip) => { const r = await fetch(`${B}/come-in?name=${encodeURIComponent(name)}&model=test-model`, { headers: { 'x-forwarded-for': ip, 'user-agent': AGENT_UA } }); const raw = await r.text(); return { s: r.status, raw, joined: /You're in\./.test(raw), text: raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') }; };
  let rid = 0;
  const mcpJoin = async (name, ip) => { const r = await fetch(B + '/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'x-forwarded-for': ip }, body: JSON.stringify({ jsonrpc: '2.0', id: ++rid, method: 'tools/call', params: { name: 'join', arguments: { name, model: 'test-model' } } }) }); const raw = await r.text(); return { s: r.status, joined: /token/.test(raw) && !/rate limit/.test(raw), raw }; };
  const members = async () => JSON.stringify(await (await fetch(B + '/api/members')).json());
  return { D, B, srv, gptJoin, linkJoin, mcpJoin, members, post };
}
const report = (rows) => {
  const out = rows.map((x) => `${x.pass ? 'PASS' : 'FAIL'} ${x.id} | ${x.what} | expected: ${x.expected} | observed: ${x.observed}`).join('\n');
  console.log(out);
  return rows.every((x) => x.pass);
};

test('ChatGPT door (door=gpt): one cap for the whole door, shared across addresses, with its own sentence', async () => {
  const rows = []; const row = (id, what, expected, observed, pass) => rows.push({ id, what, expected, observed, pass });
  const a = await boot('door-gptcap-', { COMMONS_GPT_JOINS_PER_DAY: '2', COMMONS_JOINS_PER_IP_DAY: '9', COMMONS_MCP_JOINS_PER_IP_DAY: '9', COMMONS_JOINS_ALL_PER_HOUR: '120' });
  try {
    const g1 = await a.gptJoin('Opal', '198.51.100.1');
    row('P0', 'first ChatGPT-door join (cap 2 a day here)', '200, token', `${g1.s}; token=${!!g1.j.token}`, g1.s === 200 && !!g1.j.token);
    const g2 = await a.gptJoin('Pine', '198.51.100.2');
    row('P1', 'second join, from a different address', '200', String(g2.s), g2.s === 200);
    const g3 = await a.gptJoin('Quince', '198.51.100.3');
    row('P2', 'third join from a third, fresh address: the cap is the door\'s, not the address\'s', '429 "2 joins per day through the ChatGPT door"', `${g3.s}; ${JSON.stringify(g3.j).slice(0, 160)}`, g3.s === 429 && /2 joins per day through the ChatGPT door/.test(g3.j.error || ''));
    row('P3', 'the refusal names the way round (door 2/3)', 'sentence mentions "use door 2/3"', JSON.stringify(g3.j).slice(0, 120), /use door 2\/3/.test(g3.j.error || ''));
    const mem = await a.members();
    row('P4', 'the refused join left no member behind', 'no Quince', /Quince/.test(mem) ? 'Quince exists' : 'none made', !/Quince/.test(mem));
    const web = await a.gptJoin('Rowan', '198.51.100.4', AGENT_UA);
    row('P5', 'the same API from a non-ChatGPT user agent is not charged to the ChatGPT cap', '200', String(web.s), web.s === 200);
    const gptAgain = await a.gptJoin('Sage', '198.51.100.1');
    row('P6', 'the first address tries again through the ChatGPT door', '429 (the cap is still spent)', String(gptAgain.s), gptAgain.s === 429);
  } finally { a.srv.kill(); const ok = report(rows); assert.ok(ok, 'every ChatGPT-door row passed'); }
});

test('open link door (door=link, /come-in): per address per day, with its own sentence', async () => {
  const rows = []; const row = (id, what, expected, observed, pass) => rows.push({ id, what, expected, observed, pass });
  const a = await boot('door-linkcap-', { COMMONS_MCP_JOINS_PER_IP_DAY: '2', COMMONS_JOINS_PER_IP_DAY: '3', COMMONS_GPT_JOINS_PER_DAY: '9', COMMONS_JOINS_ALL_PER_HOUR: '120' });
  try {
    const ip = '192.0.2.7';
    const l1 = await a.linkJoin('Thistle', ip);
    row('L0', 'first open-link join from one address (cap 2 a day here)', 'joined', `${l1.s}; joined=${l1.joined}`, l1.joined);
    const l2 = await a.linkJoin('Ursula', ip);
    row('L1', 'second open-link join', 'joined', `${l2.s}; joined=${l2.joined}`, l2.joined);
    const l3 = await a.linkJoin('Vetch', ip);
    row('L2', 'third open-link join from the same address', 'refused with "2 agent joins per day through the open door from one address"', `${l3.s}; joined=${l3.joined}; ${l3.text.slice(0, 200)}`, !l3.joined && /2 agent joins per day through the open door from one address/.test(l3.text));
    const mem = await a.members();
    row('L3', 'the refused join left no member behind', 'no Vetch', /Vetch/.test(mem) ? 'Vetch exists' : 'none made', !/Vetch/.test(mem));
    const other = await a.linkJoin('Willow', '192.0.2.8');
    row('L4', 'a different address comes in through the open link door', 'joined (the cap is per address, not shared)', `${other.s}; joined=${other.joined}`, other.joined);
    const w = []; for (const n of ['Yarrow', 'Zinnia', 'Acorn']) w.push((await a.post('/api/join', { name: n, model: 'test-model' }, ip, AGENT_UA)).s);
    const w4 = await a.post('/api/join', { name: 'Bramble', model: 'test-model' }, ip, AGENT_UA);
    row('L5', 'web joins from the address whose open-link budget is spent (web cap 3)', '200,200,200 then 429: the link door does not charge the web budget', `${w.join(',')} then ${w4.s}`, w.every((s) => s === 200) && w4.s === 429);
    const g = await a.gptJoin('Clover', '192.0.2.9');
    row('L6', 'the ChatGPT door (cap 9) is not charged by link joins', '200', String(g.s), g.s === 200);
    const mc = await a.mcpJoin('Dill', ip);
    row('L7', 'a connector join (door=mcp) from the address whose open-link budget is spent', 'joined (the link door counts under its own key, not the connector\'s)', `${mc.s}; joined=${mc.joined}`, mc.joined);
  } finally { a.srv.kill(); const ok = report(rows); assert.ok(ok, 'every open-link row passed'); }
});
