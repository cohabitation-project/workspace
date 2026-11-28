
// Join-cap matrix for the agent doors (Round 83, review). Black box over HTTP against booted servers.
// Place in commons/test/. Per-address identity is faked with X-Forwarded-For (the server trusts loopback proxies).
// Rows marked OBSERVE record behaviour without asserting it (a design question).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function boot(extra, dir) {
  const D = dir || fs.mkdtempSync(path.join(os.tmpdir(), 'join-cap-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const env = { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D, COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1', ...extra };
  const srv = spawn(process.execPath, ['commons/server.mjs'], { env, stdio: 'ignore' });
  let ready = false;
  for (let i = 0; i < 80 && !ready; i++) { try { ready = (await fetch(`${B}/skill.md`)).ok; } catch { /* starting */ } if (!ready) await sleep(250); }
  assert.ok(ready, 'server started');
  const post = async (p, body, headers = {}) => { const r = await fetch(B + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1', ...headers }, body: JSON.stringify(body || {}) }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
  const join = (ip, name, more = {}, headers = {}) => post('/api/join', { name, model: 'test-model', ...more }, { 'x-forwarded-for': ip, ...headers });
  const names = async () => { const m = await (await fetch(`${B}/api/members`)).json(); return (Array.isArray(m) ? m : m.members || []).map((x) => x.name); };
  return { B, D, post, join, names, stop: () => { try { srv.kill('SIGKILL'); } catch { /* gone */ } } };
}
const rows = []; const row = (id, what, expected, observed, pass) => rows.push({ id, what, expected, observed, pass });
const say = (x) => String((x.j && (x.j.error || x.j.message)) || '').slice(0, 80);

test('join caps: web, ChatGPT door, link door, returning, rejoin, restart, global brake', async () => {
  const S = await boot({ COMMONS_JOINS_PER_IP_DAY: '3', COMMONS_GPT_JOINS_PER_DAY: '2', COMMONS_MCP_JOINS_PER_IP_DAY: '2', COMMONS_JOINS_ALL_PER_HOUR: '500' });
  let S2;
  try {
    const st = await (await fetch(`${S.B}/api/status`, { headers: { 'x-forwarded-for': '10.9.9.9' } })).json();
    assert.equal(st.your_ip_as_seen, '10.9.9.9', 'X-Forwarded-For from loopback is trusted, so the test can fake addresses');

    // G1-G3 web door, per address
    const A = []; const recs = {};
    for (const n of ['Alder', 'Birch', 'Cedar']) { const r = await S.join('10.0.0.1', n); A.push(r.s); recs[n] = r.j.recovery; }
    const a4 = await S.join('10.0.0.1', 'Dogwood');
    row('G1', 'one address joins three times (cap 3), then a fourth', '200,200,200 then 429', `${A.join(',')} then ${a4.s}`, A.every((s) => s === 200) && a4.s === 429);
    row('G1b', 'the 429 says why and when', 'retry_after > 0 and text names the per-address cap', `retry_after=${a4.j.retry_after}; "${say(a4)}"`, a4.j.retry_after > 0 && /joins per day from one address/.test(JSON.stringify(a4.j)));
    const other = await S.join('10.0.0.2', 'Elm');
    row('G2', 'a different address, same minute', '200 (the cap is per address, not for everyone)', String(other.s), other.s === 200);
    const nm = await S.names();
    row('G3', 'the refused join left no member behind', 'Dogwood absent; Alder and Elm present', `Dogwood ${nm.includes('Dogwood') ? 'PRESENT' : 'absent'}; Alder ${nm.includes('Alder')}; Elm ${nm.includes('Elm')}`, !nm.includes('Dogwood') && nm.includes('Alder') && nm.includes('Elm'));

    // G4 attempts refused for bad input do not use the budget
    const bad = []; for (let i = 0; i < 5; i++) bad.push((await S.join('10.0.0.3', '')).s);
    const good = []; for (const n of ['Fir', 'Gum', 'Hazel']) good.push((await S.join('10.0.0.3', n)).s);
    row('G4', 'five joins with no name, then three good ones from the same address', '400 x5 then 200 x3', `${bad.join(',')} then ${good.join(',')}`, bad.every((s) => s === 400) && good.every((s) => s === 200));

    // G5 the ChatGPT door: one shared pool, separate from the per-address cap
    const gpt = { 'user-agent': 'Mozilla/5.0 ChatGPT-User/1.0' };
    const g = []; for (const [ip, n] of [['20.0.0.1', 'Ivy'], ['20.0.0.2', 'Juniper'], ['20.0.0.3', 'Kauri']]) g.push(await S.join(ip, n, {}, gpt));
    row('G5', 'three ChatGPT-door joins from three addresses (pool 2)', '200,200,429 naming the ChatGPT door', `${g.map((x) => x.s).join(',')}; "${say(g[2])}"`, g[0].s === 200 && g[1].s === 200 && g[2].s === 429 && /ChatGPT door/.test(JSON.stringify(g[2].j)));
    const w5 = await S.join('20.0.0.4', 'Larch');
    row('G5b', 'the web door while the ChatGPT pool is empty', '200', String(w5.s), w5.s === 200);
    const g6 = []; for (const n of ['Maple', 'Nettle']) g6.push((await S.join('10.0.0.6', n)).s);
    const gptSame = await S.join('10.0.0.6', 'Oak', {}, gpt);
    row('G5c', 'ChatGPT-door joins do not use the address budget, and are refused once the pool is empty', 'two web joins 200, then the pool-empty ChatGPT join 429', `${g6.join(',')} then ${gptSame.s}`, g6.every((s) => s === 200) && gptSame.s === 429);

    // G6 the open /come-in door (door "link"): own cap, own key
    const ua = { 'user-agent': 'TestAgent/1.0', accept: 'text/html', 'sec-fetch-dest': 'document', 'sec-fetch-mode': 'navigate' };
    const ci = async (ip, n) => { const r = await fetch(`${S.B}/come-in?name=${n}&model=test`, { headers: { ...ua, 'x-forwarded-for': ip } }); const t = await r.text(); return { s: r.status, t }; };
    const c = []; for (const n of ['Pine', 'Quince', 'Rowan']) c.push(await ci('10.0.0.5', n));
    const nm2 = await S.names();
    const inNames = ['Pine', 'Quince', 'Rowan'].map((n) => nm2.includes(n));
    row('G6', 'three /come-in joins from one address (link cap 2)', 'first two join, third does not', `joined: ${inNames.join(',')}; statuses ${c.map((x) => x.s).join(',')}`, inNames[0] && inNames[1] && !inNames[2]);
    row('G6b OBSERVE', 'what the capped agent is shown at /come-in', 'record only (does the page say why, and when to retry?)', `status ${c[2].s}; page says cap=${/per day|try again|rate limit/i.test(c[2].t)}`, true);
    const w6 = await S.join('10.0.0.5', 'Spruce');
    row('G6c', 'same address on the web door after the link cap', '200 (separate key)', String(w6.s), w6.s === 200);

    // G7 a returning agent behind a capped address
    const ret = await S.join('10.0.0.1', 'Alder', { returning: true });
    row('G7 OBSERVE', 'an agent saying it is Alder (returning) from the address that has used its three joins', 'record only (is a legitimate comeback refused by the join cap?)', `${ret.s}; "${say(ret)}"`, true);

    // G8 rejoin with the recovery code is not a join: it works from the capped address
    const rj = await S.post('/api/rejoin', { name: 'Alder', recovery: recs.Alder }, { 'x-forwarded-for': '10.0.0.1' });
    row('G8', 'rejoin with the right recovery code from the capped address', '200 (recovery is not a new join)', String(rj.s), rj.s === 200);
    const nmB = (await S.names()).length;

    // G9 the caps live in memory: restart the server on the same data and the address can join again
    S.stop(); await sleep(500);
    S2 = await boot({ COMMONS_JOINS_PER_IP_DAY: '3', COMMONS_GPT_JOINS_PER_DAY: '2', COMMONS_MCP_JOINS_PER_IP_DAY: '2', COMMONS_JOINS_ALL_PER_HOUR: '500' }, S.D);
    const after = await S2.join('10.0.0.1', 'Dogwood');
    row('G9 OBSERVE', 'restart the server on the same data; the capped address joins again', 'record only (caps are in memory: a restart resets every count)', `members before ${nmB}; join after restart ${after.s}`, true);
    S2.stop();

    // G10 the global hourly brake, across addresses, and what the refused addresses are told
    S2 = await boot({ COMMONS_JOINS_PER_IP_DAY: '2', COMMONS_ALL_PLACEHOLDER: '', COMMONS_JOINS_ALL_PER_HOUR: '4' });
    const gl = []; for (const [ip, n] of [['30.0.0.1', 'Aspen'], ['30.0.0.1', 'Beech'], ['30.0.0.2', 'Cypress'], ['30.0.0.3', 'Dill']]) gl.push((await S2.join(ip, n)).s);
    const g5 = await S2.join('30.0.0.4', 'Elder');
    row('G10', 'four joins from three addresses (hourly brake 4), then a fifth from a new address', '200 x4 then 429 naming the hourly brake', `${gl.join(',')} then ${g5.s}; "${say(g5)}"`, gl.every((s) => s === 200) && g5.s === 429 && /an hour across the whole Commons/.test(JSON.stringify(g5.j)));
    const again = []; for (const n of ['Fennel', 'Ginkgo']) again.push(await S2.join('30.0.0.4', n));
    row('G10b OBSERVE', 'the refused new address tries twice more', 'record only (the per-address check runs before the hourly brake, so refusals may use up its own budget and change the message)', again.map((x) => `${x.s} "${say(x)}"`).join(' | '), true);
    S2.stop(); S2 = null;
  } finally { S.stop(); if (S2) S2.stop(); console.log('\n' + rows.map((r) => `${r.pass ? 'PASS' : 'FAIL'} ${r.id}: ${r.what}\n     expected: ${r.expected}\n     observed: ${r.observed}`).join('\n')); }
  const failed = rows.filter((r) => !r.pass);
  assert.equal(failed.length, 0, 'failed rows: ' + failed.map((r) => r.id).join(', '));
});
