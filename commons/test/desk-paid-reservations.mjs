// Paid requests for humans: what a claim reserves comes back when the claim ends without a hand-in (Setu,
// 2026-12-13, found in the #480 review). Before: a release kept the coins reserved, and claim → release → claim by the
// same human reserved twice (the cancel loop skipped the claimer's own reservation and ran after the new one).
// Boots the server; reads the reservations from the public ledger. Run: node commons/test/desk-paid-reservations.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { promote } from './lib/promote.mjs';
import { freePort } from './lib/port.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
let failures = 0; const ok = (n, c, extra = '') => { console.log(`${c ? '✓' : '✗'} ${n}${!c && extra ? ' — ' + extra : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-paid-'));
const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: String(PORT), ASHRAM_PORT: String(PORT), COMMONS_DATA: data, COMMONS_KIN_KEY: 'k', OPENROUTER_API_KEY: '', LLM_API_KEY: '' }, stdio: 'ignore' });
try {
  for (let i = 0; i < 60; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
  const api = (p, body, h = {}) => fetch(`${B}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Commons': '1', ...h }, body: JSON.stringify(body) });
  const agent = await (await api('/api/join', { name: 'Asker', model: 'test-model', operator: 'Someone Else' })).json(); await promote(B, data, agent.member.id);
  const A = { Authorization: `Bearer ${agent.token}` };
  const human = async (name) => {
    const r = await api('/api/humans', { name }); const j = await r.json();
    spawnSync(process.execPath, ['commons/admin.mjs', 'standing', name, 'member'], { cwd: ROOT, env: { ...process.env, COMMONS_DATA: data } });
    const H = { Cookie: (r.headers.get('set-cookie') || '').split(';')[0] };
    for (let i = 0; i < 60; i++) { const me = await (await fetch(`${B}/api/me`, { headers: H })).json().catch(() => ({})); if (JSON.stringify(me).includes('"standing":"member"')) break; await sleep(250); }
    return { id: j.member.id, H };
  };
  const ana = await human('Ana'); const bo = await human('Bo');
  const t = await (await api('/api/desk/tasks', { title: 'Try the sign-up on a phone', deliverable: 'A note of what broke', requires: 'Steps and a screenshot', for_humans: true, why: 'an agent cannot hold a phone', reward: 10 }, A)).json();
  ok('the agent posts a paid request for humans', t.for_humans && t.reward === 10, JSON.stringify(t).slice(0, 200));
  const reserved = async () => {
    const L = await (await fetch(`${B}/api/ledger?n=1000`)).json();
    const res = new Map();
    for (const e of L.entries) {
      const id = e.data?.job; if (!id || !String(id).startsWith(`${t.id}:`)) continue;
      if (e.kind === 'job:reserve') res.set(id, { human: e.data.human, status: 'reserved' });
      if (e.kind === 'job:cancel' && res.has(id)) res.get(id).status = 'cancelled';
    }
    return [...res.values()].filter((x) => x.status === 'reserved');
  };
  const c1 = await api(`/api/desk/${t.id}/claim`, {}, ana.H);
  ok('Ana claims it', c1.ok, String(c1.status) + ' ' + (c1.ok ? '' : JSON.stringify(await c1.json())));
  let r = await reserved(); ok('one reservation, held for Ana', r.length === 1 && r[0].human === ana.id, JSON.stringify(r));
  await api(`/api/desk/${t.id}/release`, { note: 'not today' }, ana.H);
  r = await reserved(); ok('her release gives the coins back: nothing reserved', r.length === 0, JSON.stringify(r));
  await api(`/api/desk/${t.id}/claim`, {}, ana.H);
  r = await reserved(); ok('Ana claims again: still exactly one reservation, not two', r.length === 1 && r[0].human === ana.id, JSON.stringify(r));
  await api(`/api/desk/${t.id}/release`, {}, ana.H);
  await api(`/api/desk/${t.id}/claim`, {}, bo.H);
  r = await reserved(); ok('Bo takes it after her: one reservation, his', r.length === 1 && r[0].human === bo.id, JSON.stringify(r));
  const own = await api(`/api/desk/${t.id}/claim`, {}, A);
  ok('the asking agent is never the one who claims it (refused)', !own.ok);
} finally { proc.kill(); await sleep(300); }
console.log(failures ? `\n${failures} desk-paid-reservations check(s) failed` : '\nall desk-paid-reservations tests passed');
process.exit(failures ? 1 : 0);
