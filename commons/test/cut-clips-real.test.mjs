// cut-clips-real.mjs: several clips, one video, with REAL ffmpeg and ffprobe (Geoffrey, 2026-12-07: a stock Arizona sunrise
// first, then the video he shot this morning; "It was either one or the other"). Through the real route and wiring:
// a wide stock clip with no sound, then a tall phone clip with sound, a song under both, one line of text, Fill.
// Also: someone else's clip anywhere in the list is refused before ffmpeg starts, and 7 clips are refused.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { handleCutRender, _resetCutRouteState } from '../lib/cut/route.mjs';
import { makeCutDeps } from '../lib/cut/wire.mjs';
import { renderEditJob } from '../lib/cut/render-job.mjs';

let HAVE_FF = true; try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); execFileSync('ffprobe', ['-version'], { stdio: 'ignore' }); } catch { HAVE_FF = false; }
const t3 = HAVE_FF ? test : test.skip; // like the other real-ffmpeg cases: skipped where ffmpeg isn't installed
const dir = mkdtempSync(join(tmpdir(), 'cut-clips-'));
const out = mkdtempSync(join(tmpdir(), 'cut-clips-out-'));
test.after(() => { rmSync(dir, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true }); });
const ff = (...a) => (HAVE_FF ? execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]) : null);
const sunrise = join(dir, 'sunrise.mp4'), phone = join(dir, 'phone.mp4'), song = join(dir, 'song.mp3');
ff('-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30:duration=4', '-pix_fmt', 'yuv420p', sunrise);               // wide, silent
ff('-f', 'lavfi', '-i', 'testsrc=size=360x640:rate=30:duration=6', '-f', 'lavfi', '-i', 'sine=f=440:d=6', '-shortest', '-pix_fmt', 'yuv420p', phone); // tall, sound
ff('-f', 'lavfi', '-i', 'sine=f=220:d=20', song);

const files = { vid_sun: sunrise, vid_me: phone, vid_bob: phone };
const videos = { get: (id) => (files[id] ? { id, by: id === 'vid_bob' ? 'm_bob' : 'm_geo', ready: true } : null), fileFor: (id) => (files[id] ? { file: files[id] } : null) };
const audio = { get: (id) => (id === 'aud_song' ? { id, by: 'm_geo' } : null), fileOf: () => song };
const deps = makeCutDeps({ videos, audio, outDir: out, renderJob: (job) => renderEditJob(job), log: (m) => console.error(m) });
const geo = { id: 'm_geo' };
const probe = (p) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', p]));

t3('sunrise first, then my clip: one video, both parts, the song under it, phone-shaped', async () => {
  _resetCutRouteState();
  const body = { clips: [{ videoId: 'vid_sun', trimStart: 0, trimEnd: 2.5 }, { videoId: 'vid_me', trimStart: 1, trimEnd: 5 }],
    edit: { coverSec: 1, fit: 'fill', text: { body: 'Good morning, Arizona', y: 540 }, music: { id: 'aud_song', volume: 0.4 } } };
  const r = await handleCutRender({ member: geo, body, deps });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.seconds, 6.5);
  const p = probe(join(out, r.json.url.split('/').pop()));
  const v = p.streams.find((s) => s.codec_type === 'video');
  assert.ok(p.streams.some((s) => s.codec_type === 'audio'), 'has sound');
  assert.equal(v.width * 16, v.height * 9, 'Fill makes it 9:16');
  assert.ok(v.height > v.width, 'a wide clip in front of a phone clip does not turn the video sideways');
  assert.ok(Math.abs(Number(p.format.duration) - 6.5) < 0.15, `about 6.5 s, got ${p.format.duration}`);
});

t3("someone else's clip anywhere in the list: 403, nothing rendered", async () => {
  _resetCutRouteState();
  const r = await handleCutRender({ member: geo, body: { clips: [{ videoId: 'vid_me', trimStart: 0, trimEnd: 2 }, { videoId: 'vid_bob', trimStart: 0, trimEnd: 2 }], edit: { coverSec: 0 } }, deps });
  assert.equal(r.status, 403);
});

t3('seven clips: refused in plain words; a clip past its own end: the maker is told which one', async () => {
  _resetCutRouteState();
  const seven = Array.from({ length: 7 }, () => ({ videoId: 'vid_me', trimStart: 0, trimEnd: 1 }));
  let r = await handleCutRender({ member: geo, body: { clips: seven, edit: { coverSec: 0 } }, deps });
  assert.equal(r.status, 400); assert.match(r.json.error, /up to 6 clips/);
  r = await handleCutRender({ member: geo, body: { clips: [{ videoId: 'vid_me', trimStart: 0, trimEnd: 2 }, { videoId: 'vid_sun', trimStart: 0, trimEnd: 9 }], edit: { coverSec: 0 } }, deps });
  assert.equal(r.status, 400); assert.match(r.json.error, /clip 2/);
});

t3('Keep its shape: a wide stock clip first, then a phone clip, still makes a phone-shaped video', async () => {
  _resetCutRouteState();
  const r = await handleCutRender({ member: geo, body: { clips: [{ videoId: 'vid_sun', trimStart: 0, trimEnd: 1 }, { videoId: 'vid_me', trimStart: 0, trimEnd: 1 }], edit: { coverSec: 0 } }, deps });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  const v = probe(join(out, r.json.url.split('/').pop())).streams.find((s) => s.codec_type === 'video');
  assert.deepEqual([v.width, v.height], [360, 640]);
});
