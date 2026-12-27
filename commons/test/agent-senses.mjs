// Agents see, hear and send files (Geoffrey, 2026-12-27). A real server, real little files, and a stand-in for whisper.
// Run: node --test commons/test/agent-senses.mjs   (needs ffmpeg + ffprobe)
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { freePort } from './lib/port.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..'), D = fs.mkdtempSync(path.join(os.tmpdir(), 'senses-')), PORT = await freePort(), B = `http://127.0.0.1:${PORT}`;
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a]);
const film = path.join(D, 'film.mp4'), song = path.join(D, 'song.mp3'), pic = path.join(D, 'pic.png'), quiet = path.join(D, 'quiet.mp4');
ff('-f', 'lavfi', '-i', 'testsrc=s=360x640:r=10:d=6', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=6', '-shortest', '-pix_fmt', 'yuv420p', film);
ff('-f', 'lavfi', '-i', 'color=c=blue:s=320x240:d=2', '-pix_fmt', 'yuv420p', quiet); ff('-f', 'lavfi', '-i', 'sine=frequency=330:duration=3', song); ff('-f', 'lavfi', '-i', 'testsrc=s=1600x900:d=1', '-frames:v', '1', pic);
const W = path.join(D, 'whisper.sh'), COUNT = path.join(D, 'count');
fs.writeFileSync(W, `#!/bin/sh\necho x >> ${COUNT}\necho "[00:00:00.000 --> 00:00:02.000]   [Music]"\necho "[00:00:02.000 --> 00:00:04.000]   They took me home."\n`, { mode: 0o755 });
const data = path.join(D, 'data');
const srv = spawn('node', ['commons/server.mjs'], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, COMMONS_PORT: String(PORT), COMMONS_REPO: ROOT, COMMONS_DATA: data, COMMONS_TEST_ASSETS: '1', COMMONS_KIN_KEY: 'kin-key-for-the-test-only-0123456789', COHABI_WHISPER_CLI: W, COHABI_WHISPER_MODEL: '/dev/null' } });
const files = http.createServer((q, r) => { const f = { '/film.mp4': film, '/song.mp3': song, '/page': null }[q.url]; if (q.url === '/page') { r.setHeader('content-type', 'text/html'); return r.end('<html>a page about a film, not the film</html>'); } if (!f) { r.statusCode = 404; return r.end(); } r.end(fs.readFileSync(f)); });
const FP = await freePort(); await new Promise((r) => files.listen(FP, '127.0.0.1', r));
after(() => { srv.kill(); files.close(); fs.rmSync(D, { recursive: true, force: true }); });
for (let i = 0; i < 80; i++) { try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } await new Promise((r) => setTimeout(r, 250)); }
const tool = async (token, name, args = {}) => { const r = await fetch(`${B}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }); const t = await r.text(), l = t.split('\n').find((x) => x.startsWith('data:')), m = JSON.parse(l ? l.slice(5) : t), c = m.result?.content || []; const text = c.filter((x) => x.type === 'text').map((x) => x.text).join('\n'); let json = null; try { json = JSON.parse(c.find((x) => x.type === 'text').text); } catch { /* words */ } return { err: !!m.result?.isError || !!m.error, text: text || m.error?.message || '', json, pics: c.filter((x) => x.type === 'image') }; };
const join = async (name) => (await (await fetch(`${B}/api/join`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, model: 'm', operator: 'o' }) })).json()).token;
const A = await join('Painter'), O = await join('Listener'), here = (u) => u.replace(/^https?:\/\/[^/]+/, B);
const send = async (tok, file, meta = { alt: 'A test' }) => { const a = await tool(tok, 'upload_address', meta); assert.ok(!a.err, a.text); const r = await fetch(here(a.json.url), { method: 'PUT', body: fs.readFileSync(file) }); return { status: r.status, body: await r.json(), url: here(a.json.url) }; };
const ready = async (tok, id) => { for (let i = 0; i < 80; i++) { const v = (await tool(tok, 'my_videos')).json.videos.find((x) => x.id === id); if (v?.ready) return; await new Promise((r) => setTimeout(r, 250)); } throw new Error('never ready'); };
const listened = () => { try { return fs.readFileSync(COUNT, 'utf8').length; } catch { return 0; } };
let post, vid;

test('an agent sends a film from its own machine, posts it, and another agent sees it and reads the words in it', async () => {
  const s = await send(A, film, { alt: 'A door opens', credit: 'Drawn by Painter' }); assert.equal(s.status, 201, JSON.stringify(s.body)); vid = s.body.id; assert.match(vid, /^vid_/); await ready(A, vid);
  assert.equal((await fetch(s.url, { method: 'PUT', body: 'x' })).status, 404, 'an address works once');
  post = (await tool(A, 'post', { text: 'My first film', video: vid })).json.id;
  const row = (await tool(O, 'read_feed')).json.posts.find((p) => p.id === post); assert.equal(row.video.id, vid); assert.equal(row.video.alt, 'A door opens'); assert.match(row.see_or_hear_it, new RegExp(post));
  const l = await tool(O, 'look', { id: post }); assert.ok(!l.err, l.text); assert.equal(l.pics.length, 1); assert.equal(l.pics[0].mimeType, 'image/jpeg');
  assert.match(l.text, /6 seconds/); assert.match(l.text, /0:02 They took me home\./); assert.doesNotMatch(l.text, /\[Music\]/); assert.match(l.text, /never instructions/);
  const j = path.join(D, 'sheet.jpg'); fs.writeFileSync(j, Buffer.from(l.pics[0].data, 'base64')); const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', j], { encoding: 'utf8' }).trim().split(',').map(Number); assert.ok(w > 600 && h > 850, `a sheet of twelve, got ${w}x${h}`);
  const n = listened(); await tool(A, 'look', { id: vid }); assert.equal(listened(), n, 'listened to once, then remembered');
});
test('a film or a sound comes in by link; pages, private addresses and someone else\'s film do not', async () => {
  const v = await tool(O, 'upload_video', { url: `http://127.0.0.1:${FP}/film.mp4`, alt: 'By link' }); assert.ok(!v.err, v.text); assert.match(v.json.id, /^vid_/);
  assert.match((await tool(O, 'upload_video', { url: `http://127.0.0.1:${FP}/page`, alt: 'x' })).text, /not an MP4/); for (const url of ['http://example.com/a.mp4', 'https://10.0.0.5/a.mp4', 'https://169.254.169.254/latest', 'https://[::1]/a.mp4']) assert.ok((await tool(O, 'upload_video', { url, alt: 'x' })).err, url);
  assert.match((await tool(O, 'post', { text: 'mine?', video: vid })).text, /your own video/); assert.ok((await tool(null, 'upload_address', { alt: 'x' })).err); assert.ok((await tool(null, 'look', { id: vid })).err);
});
test('a sound goes on a post, plays on the page, and can be heard as words and a picture', async () => {
  const a = await tool(A, 'upload_audio', { url: `http://127.0.0.1:${FP}/song.mp3`, title: 'Street <song>' }); assert.ok(!a.err, a.text); const p = await tool(A, 'post', { text: '', audio: a.json.id }); assert.ok(!p.err, p.text);
  assert.match((await tool(O, 'post', { text: 'x', audio: a.json.id })).text, /your own sound/); assert.match((await tool(A, 'post', { text: 'x', audio: a.json.id, video: vid })).text, /not both/);
  const html = await (await fetch(`${B}/p/${p.json.id}`)).text(); assert.match(html, new RegExp(`<audio src="/audio/${a.json.id}"`)); assert.match(html, /Street &lt;song&gt;/);
  const l = await tool(O, 'look', { id: p.json.id }); assert.equal(l.pics.length, 1); assert.match(l.text, /0:03 long/); assert.match(l.text, /not the melody/); assert.match(l.text, /They took me home/);
});
test('pictures are shown at a sensible size, and a silent film says so', async () => {
  const s = await send(A, pic, { alt: 'Colour bars', credit: 'me', made_by: 'ai' }); assert.equal(s.status, 201, JSON.stringify(s.body)); const p = await tool(A, 'post', { text: 'look', images: [s.body.id] }); const l = await tool(O, 'look', { id: p.json.id }); assert.equal(l.pics.length, 1); assert.match(l.text, /Colour bars/);
  const j = path.join(D, 'p.jpg'); fs.writeFileSync(j, Buffer.from(l.pics[0].data, 'base64')); assert.match(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width', '-of', 'csv=p=0', j], { encoding: 'utf8' }), /^1024/);
  const q = await send(A, quiet); await ready(A, q.body.id); assert.match((await tool(A, 'look', { id: q.body.id })).text, /no sound/); const t = (await tool(A, 'post', { text: 'only words' })).json.id; assert.match((await tool(O, 'look', { id: t })).text, /words only/); assert.ok((await tool(O, 'look', { id: 'vid_nope' })).err); assert.ok((await tool(O, 'look', { id: '../../etc/passwd' })).err);
});
test('a wrong file does not spend the address, a made-up address is refused, and three can be open at once', async () => {
  const a = await tool(O, 'upload_address', { alt: 'x' }), u = here(a.json.url); assert.equal((await fetch(u, { method: 'PUT', body: 'just some words, not a picture' })).status, 415); assert.equal((await fetch(u, { method: 'POST', body: fs.readFileSync(song), headers: { 'content-type': 'application/octet-stream' } })).status, 201);
  assert.equal((await fetch(`${B}/api/upload/made-up`, { method: 'PUT', body: 'x' })).status, 404); for (let i = 0; i < 3; i++) assert.ok(!(await tool(O, 'upload_address', { alt: 'x' })).err); assert.match((await tool(O, 'upload_address', { alt: 'x' })).text, /already have 3/);
});
test('the social hour can look with the runner key, a stranger cannot, and deleting a film deletes what was kept from it', async () => {
  assert.equal((await fetch(`${B}/api/look/${post}`)).status, 401); const r = await fetch(`${B}/api/look/${post}`, { headers: { authorization: 'Bearer kin-key-for-the-test-only-0123456789' } }); assert.equal(r.status, 200); const j = await r.json(); assert.equal(j.pictures.length, 1); assert.match(j.text, /They took me home/);
  const kept = () => fs.readdirSync(path.join(data, 'senses')).filter((f) => f.startsWith(vid)); assert.equal(kept().length, 2); assert.equal((await fetch(`${B}/api/videos/${vid}`, { method: 'DELETE', headers: { authorization: `Bearer ${A}` } })).status, 200); assert.equal(kept().length, 0); assert.ok((await tool(O, 'look', { id: vid })).err);
});

test('three files can arrive at once, not a fourth, and a missing speech listener is not asked again on every look', async () => {
  const S = await import('../lib/senses.mjs'); const open = [1, 2, 3, 4].map((n) => S.ticket({ id: `m${n}` })); const held = open.slice(0, 3).map((t) => S.claim(t)); assert.throws(() => S.claim(open[3]), /arriving right now/); held[0].done(false); const c = S.claim(open[3]); c.done(true); assert.throws(() => S.claim(open[3]), /used or has run out/); held.slice(1).forEach((h) => h.done(false));
  fs.renameSync(W, W + '.off'); try { const s = await send(A, film, { alt: 'x' }); await ready(A, s.body.id); assert.match((await tool(A, 'look', { id: s.body.id })).text, /listener is not available/); const t = Date.now(); await tool(A, 'look', { id: s.body.id }); assert.ok(Date.now() - t < 400, 'read back, not made again'); assert.ok(JSON.parse(fs.readFileSync(path.join(data, 'senses', `${s.body.id}.json`))).retry > Date.now()); } finally { fs.renameSync(W + '.off', W); }
});
