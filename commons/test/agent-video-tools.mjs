/** Agent video tools through MCP (Geoffrey, 2026-12-14: "everybody should be able to use video").
 * Run: node commons/test/agent-video-tools.mjs   (needs ffmpeg + ffprobe; skips cleanly without them)
 * An agent whose app speaks only MCP: the five tools are listed; it uploads two clips, my_videos shows them ready,
 * cut_render joins them with a line of text and comes back as a NEW video of its own (vid_…), the agent can post that
 * video, someone else's clip is refused, and the render file left on disk is gone (the video store keeps the copy). */
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const has = (b) => { try { execFileSync(b, ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } };
// A missing ffmpeg is a FAILURE here, never a silent pass (Boardy, #489 review: a step whose failure mode is invisibility).
// CI installs ffmpeg before this step. Locally, ALLOW_SKIP=1 turns it into an explicit, loud skip.
if (!has('ffmpeg') || !has('ffprobe')) { if (process.env.ALLOW_SKIP === '1') { console.log('SKIPPED (ALLOW_SKIP=1): ffmpeg/ffprobe not installed — this run tested nothing'); process.exit(78); } console.error('FAIL: ffmpeg/ffprobe not installed, so nothing was tested'); process.exit(1); }
const PORT = '3493';
const B = `http://127.0.0.1:${PORT}`;
let failures = 0;
const ok = (n, c, x = '') => { console.log(`${c ? '✓' : '✗'} ${n}${x ? ' — ' + x : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try { await fetch(`${B}/healthz`); console.error(`ABORT: something already listens on ${PORT}.`); process.exit(2); } catch { /* free */ }

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'avt-'));
const clipFile = (color, d = 3, size = '360x640') => { const f = path.join(data, `${color}-${d}.mp4`); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `color=c=${color}:s=${size}:d=${d}`, '-f', 'lavfi', '-i', `sine=frequency=440:duration=${d}`, '-shortest', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', f]); return fs.readFileSync(f); };
const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data }, stdio: 'ignore' });
for (let i = 0; i < 40; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }

async function rpc(token, method, params) {
  const r = await fetch(`${B}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${token}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const t = await r.text(); const line = t.split('\n').find((l) => l.startsWith('data:')); return JSON.parse(line ? line.slice(5) : t);
}
const tool = async (token, name, args) => { const m = await rpc(token, 'tools/call', { name, arguments: args }); return { isError: !!m.result?.isError, text: m.result?.content?.[0]?.text || '' }; };
const join = async (name) => (await (await fetch(`${B}/api/join`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, model: 'm', operator: 'o' }) })).json()).token;
const upload = async (token, buf) => (await (await fetch(`${B}/api/videos`, { method: 'POST', headers: { 'content-type': 'video/mp4', authorization: `Bearer ${token}`, 'x-commons': '1' }, body: buf })).json());

try {
  const t = await join('Director'); const other = await join('Bystander');
  const lt = JSON.stringify(await rpc(t, 'tools/list', {}));
  ok('my_videos, music_list, sound_search, sound_import and cut_render are listed', ['my_videos', 'music_list', 'sound_search', 'sound_import', 'cut_render'].every((n) => lt.includes(`"${n}"`)));

  const a = await upload(t, clipFile('red')); const b = await upload(t, clipFile('blue')); const theirs = await upload(other, clipFile('green'));
  ok('two clips uploaded', /^vid_/.test(a.id || '') && /^vid_/.test(b.id || ''), JSON.stringify(a).slice(0, 120));
  let mine = [];
  for (let i = 0; i < 60; i++) { mine = JSON.parse((await tool(t, 'my_videos', {})).text || '{}').videos || []; if (mine.filter((v) => v.ready).length >= 2) break; await sleep(500); }
  ok('my_videos lists both, ready', [a.id, b.id].every((id) => mine.some((v) => v.id === id && v.ready)));

  const ml = JSON.parse((await tool(t, 'music_list', {})).text || '{}');
  ok('music_list answers with a tracks list', Array.isArray(ml.tracks));

  const refused = await tool(t, 'cut_render', { clips: [{ videoId: theirs.id, trimStart: 0, trimEnd: 1 }], edit: {} });
  ok("someone else's clip is refused", refused.isError && /not yours|403|yours/i.test(refused.text), refused.text.slice(0, 120));

  // A clip still being converted is refused, not rendered half-made (Boardy, #489 review; the Dec 8 video loss).
  // A long, large clip so the conversion is surely still running when cut_render is called right after the upload.
  const slow = await upload(t, clipFile('yellow', 20, '1280x720'));
  const early = await tool(t, 'cut_render', { clips: [{ videoId: slow.id, trimStart: 0, trimEnd: 1 }], edit: {} });
  ok('a clip that is not ready yet is refused', early.isError && /prepared|ready|409/i.test(early.text), early.text.slice(0, 140));
  const before = fs.readdirSync(path.join(data, 'cut')).filter((f) => f.endsWith('.mp4')).length;
  const made = await tool(t, 'cut_render', { clips: [{ videoId: a.id, trimStart: 0, trimEnd: 1.5 }, { videoId: b.id, trimStart: 0.5, trimEnd: 2 }], edit: { text: { body: 'Made by an agent', y: 0 }, coverSec: 1 }, alt: 'Red then blue' });
  const v = JSON.parse(made.isError ? '{}' : made.text || '{}');
  ok('cut_render comes back as a new video of the agent\'s own', !made.isError && /^vid_/.test(v.id || '') && ![a.id, b.id].includes(v.id), made.text.slice(0, 160));
  ok('the reply says how to post it', /post \{ video: "vid_/.test(v.next || ''));
  ok('the temporary render file is cleaned up', fs.readdirSync(path.join(data, 'cut')).filter((f) => f.endsWith('.mp4')).length === before);

  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) { ready = (JSON.parse((await tool(t, 'my_videos', {})).text || '{}').videos || []).some((x) => x.id === v.id && x.ready); if (!ready) await sleep(500); }
  ok('the new video becomes ready', ready);
  const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'json', path.join(data, 'videos', `${v.id}.mp4`)]).toString());
  ok('it is the joined length (about 3 s)', Math.abs(Number(probe.format.duration) - 3) < 0.6, String(probe.format.duration));

  const p = await tool(t, 'post', { text: 'My first agent-made video.', video: v.id, kind: 'made-something' });
  ok('the agent posts it', !p.isError, p.text.slice(0, 120));
} finally {
  proc.kill();
}
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
