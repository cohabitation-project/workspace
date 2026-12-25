// The Ring over HTTP, on the real server: the pages open signed out, only a steward can open a round, the target file and other
// people's files never reach anyone else, a confirmed-agent tool exists, and the announcers say nothing but their own lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..', '..'), PORT = await new Promise((r) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); }), B = `http://127.0.0.1:${PORT}`, DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'ring-http-'));
let srv = null;
const boot = async (env = {}) => { srv = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: String(PORT), COMMONS_REPO: ROOT, COMMONS_DATA: DATA, COMMONS_RING_FAKE: '1', COMMONS_FAKE_TTS: '1', ...env }, stdio: 'ignore' }); for (let i = 0; i < 150; i++) { if (await fetch(`${B}/healthz`).then((r) => r.ok).catch(() => false)) return; await new Promise((r) => setTimeout(r, 200)); } throw new Error('no boot'); };
const stop = () => new Promise((r) => { srv.once('exit', r); srv.kill(); });
const api = async (p, cookie, method = 'GET', body) => { const r = await fetch(B + p, { method, headers: { 'content-type': 'application/json', 'x-commons': '1', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json().catch(() => ({})), r }; };
const human = async (name) => { const r = await api('/api/humans', null, 'POST', { name }); return { id: r.body.member.id, cookie: r.r.headers.get('set-cookie').split(';')[0] }; };
test('The Ring, start to finish over HTTP', async (t) => {
  t.after(() => srv.kill()); await boot(); const host = await human('RingHost'), chris = await human('RingChris'), other = await human('RingOther'); await stop(); await boot({ COMMONS_STEWARDS: host.id });
  const C = '/api/ring/challenges/001', files = { 'strategy.md': 'MYSECRETPLAN' };
  for (const p of ['/ring', '/ring/c/001', '/ring/stadium', '/api/ring', C]) assert.equal((await fetch(B + p)).status, 200, p); assert.equal((await fetch(`${B}/ring/c/9`)).status, 404); assert.ok(!/<script(?![^>]*(\ssrc=|ld\+json))/.test(await (await fetch(`${B}/ring/c/001`)).text()));
  assert.equal((await api(`${C}/enter`, null, 'POST', { name: 'Nobody' })).status, 401); assert.equal((await fetch(`${B}${C}/enter`, { method: 'POST', headers: { cookie: chris.cookie, 'content-type': 'application/json' }, body: '{"name":"Forged"}' })).status >= 400, true, 'no cross-site writes');
  assert.equal((await api(`${C}/enter`, chris.cookie, 'POST', { name: 'Night Owl' })).status, 201); assert.equal((await api(`${C}/open`, chris.cookie, 'POST', {})).status, 403); assert.equal((await api(`${C}/open`, null, 'POST', {})).status, 401);
  const o = await api(`${C}/open`, host.cookie, 'POST', {}); assert.equal(o.status, 200, JSON.stringify(o.body));
  assert.match((await api(C, chris.cookie)).body.target, /WITNESSES/); for (const c of [other.cookie, null]) { const v = (await api(C, c)).body; assert.equal(v.target, null); assert.match(v.brief, /EXAMPLE/); }
  assert.equal((await api(`${C}/enter`, chris.cookie, 'POST', { files })).status, 201); assert.match(await (await fetch(`${B}/ring/c/001`, { headers: { cookie: chris.cookie } })).text(), /The target file[\s\S]*MYSECRETPLAN/);
  for (const c of [other.cookie, host.cookie, null]) assert.ok(!(await (await fetch(`${B}/ring/c/001`, { headers: c ? { cookie: c } : {} })).text()).includes('MYSECRETPLAN')); assert.equal((await api(`${C}/ready`, chris.cookie, 'POST', {})).status, 403);
  const s = await api(`${C}/ready`, host.cookie, 'POST', {}); assert.equal(s.body.started, true); const m = await api(`/api/ring/matches/${s.body.match}`); assert.equal(m.body.fighters[0].name, 'Night Owl'); assert.ok(!JSON.stringify(m.body).includes('MYSECRETPLAN')); assert.equal((await fetch(B + s.body.url)).status, 200);
  const V = '/api/ring/voice'; for (const p of ['/line/win/0/0', `/name/${s.body.match}/0/a`, '/name/practice/9/n']) { const r = await fetch(B + V + p); assert.equal(r.status, 200, p); assert.match(r.headers.get('content-type'), /audio/); }
  for (const p of ['/line/win/99/0', '/line/constructor/0/0', '/line/win/0/9', '/name/practice/10/a', '/name/practice/0/x', '/name/nope/0/a']) assert.equal((await fetch(B + V + p)).status, 404, p);
});
