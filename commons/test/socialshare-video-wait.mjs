// A video post is shared the moment it is made, while its video is still converting (Geoffrey, 2026-12-28: "when I
// posted a video on our site it went to Facebook as a link"). The other share tests run with no ffmpeg, where every
// video counts as ready at once, so they could not see it. Here a stand-in ffmpeg takes a moment, as the real one does.
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';

const D = fs.mkdtempSync(path.join(os.tmpdir(), 'shrwait-'));
const tool = (name, body) => { const f = path.join(D, name); fs.writeFileSync(f, `#!/bin/sh\n${body}\n`, { mode: 0o755 }); return f; };
// "-version" answers at once; a conversion waits, then writes its last argument (or fails when the clip says so).
const FF = tool('ffmpeg', 'case "$1" in -version) echo ok; exit 0;; esac\nfor a in "$@"; do out="$a"; done\nif grep -q BROKEN "$3" 2>/dev/null; then sleep 0.3; exit 1; fi\nsleep 0.3; echo made > "$out"');
const FP = tool('ffprobe', 'case "$1" in -version) echo ok; exit 0;; esac\necho 5');
Object.assign(process.env, { BUFFER_API_URL: 'http://fake.invalid', BUFFER_API_KEY: 'k', BUFFER_CHANNEL_IDS: 'ch_fb', COMMONS_STEWARDS: 'h_steward', FFMPEG: FF, FFPROBE: FP });
delete process.env.ZERNIO_API_KEY;
const store = await import('../lib/store.mjs'); store.init(D);
const images = await import('../lib/images.mjs'); images.init(D);
const videos = await import('../lib/videos.mjs'); videos.init(D);
const posts = await import('../lib/posts.mjs'); posts.init(D);
const share = await import('../lib/socialshare.mjs'); share.init(D);
const mk = (id, name) => { const m = { id, kind: 'human', name, created: new Date().toISOString() }; store.addMember?.(m) ?? store.putMember?.(m); return store.getMember(id) || m; };
const steward = mk('h_steward', 'Stew Ard'); const member = mk('h_member', 'Mem Ber');

const calls = [];
globalThis.fetch = async (_u, o) => { calls.push(JSON.parse(o.body).variables.input); return { ok: true, status: 200, json: async () => ({ data: { createPost: { post: { id: 'bp_' + calls.length } } } }) }; };
const videoPost = (who, bytes = 'fake mp4') => { const v = videos.upload(who, Buffer.from(bytes), { type: 'video/mp4' }); return { v, p: posts.create(who, { text: 'A video.', video: v.id }) }; };
const until = async (fn) => { for (let i = 0; i < 80; i++) { if (fn()) return true; await new Promise((r) => setTimeout(r, 50)); } return false; };

test('shared while the video converts: nothing goes out yet, then it goes out once with the video itself', async () => {
  calls.length = 0; const { v, p } = videoPost(steward);
  assert.equal(videos.get(v.id).ready, false, 'the video really is still converting');
  const q = await share.share(steward, p.id, 'https://cohabi.org');
  assert.equal(q.status, 'waiting_video'); assert.equal(calls.length, 0, 'no bare link was sent');
  assert.ok(await until(() => q.status === 'shared'), `it ended as ${q.status}`);
  assert.equal(calls.length, 1); assert.deepEqual(calls[0].assets, [{ video: { url: `https://cohabi.org/videos/${v.id}` } }]);
  await share.videoSettled(v.id); assert.equal(calls.length, 1, 'told again, it does not post twice');
});
test("a member's request approved before the video is ready waits too", async () => {
  calls.length = 0; const { p } = videoPost(member);
  const q = await share.share(member, p.id, 'https://cohabi.org'); assert.equal(q.status, 'pending');
  await share.approve(steward, q.id); assert.equal(q.status, 'waiting_video');
  assert.ok(await until(() => q.status === 'shared')); assert.ok(calls[0].assets[0].video.url);
});
test('a video that cannot be converted is never sent as a link', async () => {
  calls.length = 0; const { p } = videoPost(steward, 'BROKEN');
  const q = await share.share(steward, p.id, 'https://cohabi.org');
  assert.ok(await until(() => q.status === 'failed')); assert.equal(calls.length, 0); assert.match(q.results[0].error, /couldn't be converted/);
  await assert.rejects(() => share.share(steward, p.id, 'https://cohabi.org'), /couldn't be converted/);
});
test('a restart while waiting: the share goes on by itself', async () => {
  calls.length = 0; const { v, p } = videoPost(steward);
  await share.share(steward, p.id, 'https://cohabi.org'); videos.setSettledHook(null); // the old server is gone
  assert.ok(await until(() => videos.get(v.id).ready)); share.init(D);
  assert.ok(await until(() => share.forPost(p.id).status === 'shared')); assert.equal(calls.length, 1);
});
