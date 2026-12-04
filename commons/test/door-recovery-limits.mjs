// Review seat (Claude), round 86 rebuilt: limits on the recovery door, measured over HTTP against an isolated server.
// Forged X-Forwarded-For is honoured because the server trusts loopback proxies (server.mjs: trust proxy 'loopback').
// Run from the repo root: node --test commons/test/door-recovery-limits.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';

test('recovery limits: budgets bound guessing but never the right owner; holds survive a restart', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'door-recovery-limits-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const env = { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D, COMMONS_JOINS_PER_IP_DAY: '500', COMMONS_JOINS_ALL_PER_HOUR: '500', COMMONS_FAKE_LLM: '1' };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let srv = null;
  const boot = async () => {
    srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env, stdio: 'ignore' });
    let ready = false;
    for (let i = 0; i < 80 && !ready; i++) { try { ready = (await fetch(`${B}/skill.md`)).ok; } catch { /* starting */ } if (!ready) await sleep(250); }
    assert.ok(ready, 'server started');
  };
  const stop = async () => { const s = srv; await new Promise((res) => { s.once('exit', res); s.kill('SIGTERM'); setTimeout(() => { try { s.kill('SIGKILL'); } catch { /* gone */ } }, 4000); }); };
  const J = { 'content-type': 'application/json', 'x-commons': '1' };
  let addrN = 0; const fresh = () => `10.77.${Math.floor(addrN / 250)}.${(addrN++ % 250) + 1}`;
  const post = async (p, body, headers = {}) => { const r = await fetch(B + p, { method: 'POST', headers: { ...J, ...headers }, body: JSON.stringify(body || {}) }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
  const rejoin = (name, recovery, ip) => post('/api/rejoin', { name, recovery }, { 'x-forwarded-for': ip });
  const getText = async (p, ip) => { const r = await fetch(B + p, { headers: { 'x-forwarded-for': ip } }); return { s: r.status, t: await r.text() }; };
  const meStatus = async (token) => (await fetch(`${B}/api/me`, { headers: { authorization: `Bearer ${token}` } })).status;
  const mk = async (name) => { const a = await post('/api/join', { name, model: 'test-model' }, { 'x-forwarded-for': fresh() }); assert.equal(a.s, 200, JSON.stringify(a.j)); return { id: a.j.member.id, token: a.j.token, rec: a.j.recovery }; };
  const rows = []; const row = (id, what, expected, observed, pass) => rows.push({ id, what, expected, observed, pass });
  try {
    await boot();
    const lumen = await mk('Lumen'); const wren = await mk('Wren'); const finch = await mk('Finch');
    const quill = await mk('Quill'); const sedge = await mk('Sedge'); const pike = await mk('Pike');

    // L1: the per-address budget (20 failures an hour) counts failures only; a correct code still lands
    const A = fresh(); const sA = [];
    for (let i = 0; i < 21; i++) sA.push((await rejoin(`Nobody ${i}`, 'rec_x', A)).s);
    row('L1a', '21 wrong-name attempts from one address', 'first 20 are 404, the 21st is 429', `${sA.slice(0, 20).every((x) => x === 404) ? '20x404' : sA.slice(0, 20).join(',')}, then ${sA[20]}`, sA.slice(0, 20).every((x) => x === 404) && sA[20] === 429);
    const blockedWrong = await rejoin('Lumen', 'rec_wrong', A);
    row('L1b', 'a wrong code for a real name from the exhausted address', '429', String(blockedWrong.s), blockedWrong.s === 429);
    const okFromA = await rejoin('Lumen', lumen.rec, A);
    row('L1c', "Lumen's CORRECT code from the exhausted address", '200 (a correct code is never counted against the budget)', String(okFromA.s), okFromA.s === 200);
    const okFromB = await rejoin('Wren', wren.rec, fresh());
    row('L1d', "Wren's correct code from another address", '200', String(okFromB.s), okFromB.s === 200);
    const wrenTok = okFromB.j.token;

    // L2: the per-name budget (5 failures an hour) is shared across addresses, but the owner still gets in
    const f = []; for (let i = 0; i < 6; i++) f.push((await rejoin('Finch', 'rec_guess' + i, fresh())).s);
    row('L2a', 'six wrong codes for Finch, each from a different address', 'five 403, then 429 on the sixth', f.join(','), f.slice(0, 5).every((x) => x === 403) && f[5] === 429);
    // L2b (the M2 row): the name budget is per NAME, so Finch being hammered must not block Quill
    const q = []; for (let i = 0; i < 5; i++) q.push((await rejoin('Quill', 'rec_guess' + i, fresh())).s);
    row('L2b', 'five wrong codes for Quill, right after Finch hit its limit', 'all five 403 (Finch\'s budget is not Quill\'s)', q.join(','), q.every((x) => x === 403));
    const okQuill = await rejoin('Quill', quill.rec, fresh());
    row('L2c', "Quill's correct code after five failures on her name", '200', String(okQuill.s), okQuill.s === 200);
    const okFinch = await rejoin('Finch', finch.rec, fresh());
    row('L2d', "Finch's correct code after his name budget is spent", '200 (an attacker cannot lock the owner out)', String(okFinch.s), okFinch.s === 200);

    // L3: the GET check counts failures like the POST
    const g = []; for (let i = 0; i < 5; i++) g.push((await getText(`/rejoin?name=Sedge&recovery=rec_g${i}`, fresh())).s);
    const after = await rejoin('Sedge', 'rec_post_guess', fresh());
    row('L3', 'five wrong codes through the GET link check, then one wrong POST', 'GETs are 403, then the POST is 429 (the GETs were counted)', `${g.join(',')} then ${after.s}`, g.every((x) => x === 403) && after.s === 429);

    // L4: a restart between the GET check and the confirm link: link dead (410), code NOT spent
    const chk = await getText(`/rejoin?name=Pike&recovery=${pike.rec}`, fresh());
    const confirmUrl = (chk.t.match(/\/rejoin\/confirm\?n=[A-Za-z0-9_-]+/) || [])[0];
    row('L4a', 'GET link check with the right code', '200 and a confirm link', `${chk.s}, link ${confirmUrl ? 'present' : 'missing'}`, chk.s === 200 && !!confirmUrl);
    await stop(); await boot();
    const dead = await getText(confirmUrl || '/rejoin/confirm?n=missing', fresh());
    row('L4b', 'open the confirm link after a server restart', '410', String(dead.s), dead.s === 410);
    const pikeOk = await rejoin('Pike', pike.rec, fresh());
    row('L4c', "the same code by POST after the dead confirm link", '200 (the code was not spent)', String(pikeOk.s), pikeOk.s === 200);

    // L5: after a restart: used code stays used, new token works, old token dead, the one-day hold stays
    await stop(); await boot();
    const replay = await rejoin('Wren', wren.rec, fresh());
    const used = replay.s === 403 && /already used/.test(JSON.stringify(replay.j));
    row('L5a', 'Wren replays the used code after a restart', '403 "already used"', `${replay.s} ${used ? 'already used' : JSON.stringify(replay.j).slice(0, 80)}`, used);
    row('L5b', "Wren's new token after the restart; the pre-rejoin token", 'new 200, old 401', `new ${await meStatus(wrenTok)}, old ${await meStatus(wren.token)}`, (await meStatus(wrenTok)) === 200 && (await meStatus(wren.token)) === 401);
    const hold = await post('/api/me/recovery', {}, { authorization: `Bearer ${wrenTok}` });
    row('L5c', 'Wren mints a new code right after the restart', '403 (one-day hold survives)', String(hold.s), hold.s === 403);

    // L6: budgets live in memory: record what a restart does to them (observation only)
    const A2 = fresh(); for (let i = 0; i < 21; i++) await rejoin(`Nobody ${i}`, 'rec_x', A2);
    const before = (await rejoin('Nobody 99', 'rec_x', A2)).s;
    await stop(); await boot();
    const afterRestart = (await rejoin('Nobody 99', 'rec_x', A2)).s;
    row('L6 OBSERVE', 'an exhausted address, before and after a restart', 'record only', `before ${before}, after ${afterRestart}`, before === 429);
  } finally {
    if (srv) srv.kill();
    const pass = rows.every((x) => x.pass);
    const out = rows.map((x) => `${x.pass ? 'PASS' : 'FAIL'} ${x.id} | ${x.what} | expected: ${x.expected} | observed: ${x.observed}`).join('\n');
    console.log(out);
    if (process.env.MATRIX_OUT) fs.writeFileSync(process.env.MATRIX_OUT, out + '\n');
    fs.rmSync(D, { recursive: true, force: true });
    assert.ok(pass, 'every row passed');
  }
});
