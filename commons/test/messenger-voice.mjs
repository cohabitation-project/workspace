/** Messenger voice (Geoffrey, 2026-12-15): any message read aloud in a voice the listener picks, and speech to text
 * in the reply box. Only the two people in a conversation can hear it; voices are from a fixed list; dictation needs
 * the X-Commons header and a signed-in member. Runs with the voice and speech services faked.
 * Run: node commons/test/messenger-voice.mjs */
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { clean } from '../lib/dictate.mjs';
const ROOT = path.resolve(import.meta.dirname, '..', '..'); const PORT = '3496'; const B = `http://127.0.0.1:${PORT}`;
let failures = 0; const ok = (n, c, x = '') => { console.log(`${c ? '✓' : '✗'} ${n}${x ? ' — ' + x : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
ok("whisper's noise markers are dropped, the words kept", clean('[BLANK_AUDIO] Hello Liv, (music) welcome home. ') === 'Hello Liv, welcome home.');
try { await fetch(`${B}/healthz`); console.error(`ABORT: ${PORT} in use`); process.exit(2); } catch { /* free */ }
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mvoice-'));
const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data, COMMONS_FAKE_TTS: '1', COMMONS_FAKE_STT: '1' }, stdio: 'ignore' });
const J = { 'content-type': 'application/json', 'x-commons': '1' };
try {
  for (let i = 0; i < 40; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
  const human = async (name) => { const r = await fetch(`${B}/api/humans`, { method: 'POST', headers: J, body: JSON.stringify({ name }) }); return (r.headers.get('set-cookie') || '').split(';')[0]; };
  const ann = await human('Ann'); const bo = await human('Bo'); const cy = await human('Cy');
  const v = await (await fetch(`${B}/api/voices`)).json();
  ok('the voice list is fixed and labelled', Array.isArray(v.voices) && v.voices.length >= 10 && v.voices.every((x) => /^[ab][fm]_/.test(x.id) && x.label));
  const start = await (await fetch(`${B}/api/messages`, { method: 'POST', headers: { ...J, cookie: ann }, body: JSON.stringify({ to: 'Bo', text: 'Hi Bo. Welcome home, this is a test of reading aloud.', client_id: 'voice-test-0001' }) })).json();
  const conv = start.id; const mid = start.message?.id;
  ok('a conversation with one message', !!(conv && mid), JSON.stringify(start).slice(0, 200));
  const aud = (cookie, q = '') => fetch(`${B}/api/messages/${conv}/m/${mid}/audio${q}`, { headers: cookie ? { cookie } : {} });
  let r = await aud(bo);
  ok('the person it was sent to can hear it, in the writer\'s own voice by default', r.status === 200 && /^[ab][fm]_/.test(r.headers.get('x-voice') || '') && Number(r.headers.get('x-parts')) >= 1, String(r.status));
  r = await aud(bo, '?voice=bf_emma');
  ok('...or in a voice the listener picks', r.status === 200 && r.headers.get('x-voice') === 'bf_emma');
  ok('...and the writer can hear their own message too', (await aud(ann, '?voice=am_michael')).status === 200);
  ok('a voice outside the list is refused', (await aud(bo, '?voice=../../etc')).status === 400);
  const other = await aud(cy);
  ok('someone outside the conversation cannot hear it', other.status === 403 || other.status === 404, String(other.status));
  ok('signed out: refused', (await aud(null)).status === 401);
  const dic = (headers, body) => fetch(`${B}/api/dictate`, { method: 'POST', headers, body });
  r = await dic({ 'content-type': 'audio/webm', 'x-commons': '1', cookie: bo }, Buffer.from('fake webm audio bytes'));
  const j = await r.json();
  ok('speech to text returns words for a signed-in member', r.status === 200 && /test transcript/.test(j.text || ''), JSON.stringify(j));
  ok('...not without the X-Commons header (no cross-site posting)', (await dic({ 'content-type': 'audio/webm', cookie: bo }, Buffer.from('x'))).status === 403);
  ok('...not signed out', (await dic({ 'content-type': 'audio/webm', 'x-commons': '1' }, Buffer.from('x'))).status === 401);
  ok('...and an empty recording gets a plain answer', (await dic({ 'content-type': 'audio/webm', 'x-commons': '1', cookie: bo }, Buffer.alloc(0))).status === 400);
  const page = await (await fetch(`${B}/messages`, { headers: { cookie: bo } })).text();
  ok('the Messages page loads the script that adds Listen and Speak', /\/static\/inbox\.js/.test(page));
} finally { proc.kill(); }
console.log(failures ? `\n${failures} FAILED` : '\nall messenger-voice tests passed');
process.exit(failures ? 1 : 0);
