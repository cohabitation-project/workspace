// socialshare: the exact payload Buffer gets (Setu, 2026-11-28). Three receipts taught us this file's reasons:
// sh_eb7025c0ba45 — every channel refused Geoffrey's member-voice piece because assets was sent in Buffer's retired
// Beta shape { images: [...] } instead of [AssetInput!] = [{ image: { url } }]; and sh_424db730d45f / sh_8f75cdf5a2a0 —
// the Facebook channel has refused every share since Nov 15 with "Facebook posts require a type (post, story, or
// reel)", which needs metadata.facebook.type, sent only after Facebook itself asks (metadata is per-network and a
// channel id doesn't say its network). No server, no network: fetchImpl is always ours; no key here is real.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const D = fs.mkdtempSync(path.join(os.tmpdir(), 'shr-'));
Object.assign(process.env, { BUFFER_API_URL: 'http://fake.invalid', BUFFER_API_KEY: 'test-key', BUFFER_CHANNEL_IDS: 'ch_x,ch_bsky,ch_fb', COMMONS_STEWARDS: 'h_steward', FFMPEG: '/nonexistent/ffmpeg', FFPROBE: '/nonexistent/ffprobe' });
delete process.env.ZERNIO_API_KEY; // this file is Buffer's alone
const store = await import('../lib/store.mjs'); store.init(D);
const images = await import('../lib/images.mjs'); images.init(D);
const videos = await import('../lib/videos.mjs'); videos.init(D);
const posts = await import('../lib/posts.mjs'); posts.init(D);
const share = await import('../lib/socialshare.mjs'); share.init(D);
const core = await import('../lib/core.mjs');

const mk = (id, name, extra = {}) => { const m = { id, kind: 'human', name, created: new Date().toISOString(), ...extra }; store.addMember?.(m) ?? store.putMember?.(m); return store.getMember(id) || m; };
const steward = mk('h_steward', 'Stew Ard');
assert.ok(core.isSteward(steward), 'steward set up for the test');

// A real 2x2 PNG so posts.create's image check passes (same builder as commons/test/images.mjs).
function crc(buf) { let c, crcT = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; } let x = 0xffffffff; for (const b of buf) x = crcT[(x ^ b) & 0xff] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; }
const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t, 'latin1'), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
const png = () => { const ih = Buffer.alloc(13); ih.writeUInt32BE(2, 0); ih.writeUInt32BE(2, 4); ih[8] = 8; ih[9] = 2; return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(Buffer.alloc(14))), chunk('IEND', Buffer.alloc(0))]); };
const IMG = images.upload(steward, { data: png().toString('base64'), alt: 'a tiny square' }).id;

const posted = (id) => ({ json: async () => ({ data: { createPost: { post: { id } } } }), ok: true, status: 200 });
const refusal = (message) => ({ json: async () => ({ data: { createPost: { message } } }), ok: true, status: 200 });
const FB_NEEDS_TYPE = 'Invalid post: Facebook posts require a type (post, story, or reel).';

// A fake Buffer that refuses like the real receipts did. Records every call's input.
const fakeBuffer = (behave) => { const calls = []; const f = async (url, opts) => { const input = JSON.parse(opts.body).variables.input; calls.push(input); return behave(input, calls.length); }; f.calls = calls; return f; };

test('an image share sends assets as [AssetInput!]: [{ image: { url } }], never the Beta { images } shape', async () => {
  const p = posts.create(steward, { text: 'A post with a picture.', images: [IMG] });
  const fetchImpl = fakeBuffer(() => posted('bp_1'));
  const q = await share.share(steward, p.id, 'https://cohabi.org', { fetchImpl });
  assert.equal(q.status, 'shared');
  assert.equal(fetchImpl.calls.length, 3, 'one call per channel');
  for (const input of fetchImpl.calls) {
    assert.deepEqual(input.assets, [{ image: { url: 'https://cohabi.org/images/' + IMG } }]);
    assert.ok(!JSON.stringify(input).includes('"images"'), 'the retired Beta field never appears');
    assert.equal(input.metadata, undefined, 'no network metadata unless a channel asks for it');
  }
});

test('a text-only share sends no assets field at all', async () => {
  const p = posts.create(steward, { text: 'Words only.' });
  const fetchImpl = fakeBuffer(() => posted('bp_2'));
  const q = await share.share(steward, p.id, 'https://cohabi.org', { fetchImpl });
  assert.equal(q.status, 'shared');
  for (const input of fetchImpl.calls) assert.ok(!('assets' in input), 'no empty assets sent');
});

test('the Facebook "requires a type" refusal gets exactly one retry carrying metadata.facebook.type=post; other channels never do', async () => {
  const p = posts.create(steward, { text: 'To every channel.' });
  const fetchImpl = fakeBuffer((input) => {
    if (input.channelId !== 'ch_fb') return posted('bp_' + input.channelId);
    return input.metadata?.facebook?.type === 'post' ? posted('bp_fb') : refusal(FB_NEEDS_TYPE);
  });
  const q = await share.share(steward, p.id, 'https://cohabi.org', { fetchImpl });
  assert.equal(q.status, 'shared', 'all three channels end ok');
  assert.equal(fetchImpl.calls.length, 4, 'three first attempts plus exactly one Facebook retry');
  const fbCalls = fetchImpl.calls.filter((c) => c.channelId === 'ch_fb');
  assert.equal(fbCalls.length, 2);
  assert.equal(fbCalls[0].metadata, undefined, 'first Facebook attempt sends no metadata');
  assert.deepEqual(fbCalls[1].metadata, { facebook: { type: 'post' } });
  for (const c of fetchImpl.calls.filter((x) => x.channelId !== 'ch_fb')) assert.equal(c.metadata, undefined);
  const fbRec = q.results.find((r) => r.channel === 'ch_fb');
  assert.equal(fbRec.ok, true); assert.equal(fbRec.buffer_post, 'bp_fb');
});

test('any other refusal is never retried, and the receipt keeps its words', async () => {
  const p = posts.create(steward, { text: 'Refused elsewhere.' });
  const fetchImpl = fakeBuffer((input) => input.channelId === 'ch_x' ? refusal('Text is too long for this channel.') : posted('bp_' + input.channelId));
  const q = await share.share(steward, p.id, 'https://cohabi.org', { fetchImpl });
  assert.equal(fetchImpl.calls.length, 3, 'no retry for an unrecognized refusal');
  assert.equal(q.status, 'partly');
  const xRec = q.results.find((r) => r.channel === 'ch_x');
  assert.equal(xRec.ok, false); assert.equal(xRec.error, 'Text is too long for this channel.');
});

test('a retry that still refuses stays a plain failure, not a loop', async () => {
  const p = posts.create(steward, { text: 'Facebook stays unhappy.' });
  const fetchImpl = fakeBuffer((input) => input.channelId === 'ch_fb' ? refusal(FB_NEEDS_TYPE) : posted('bp_' + input.channelId));
  const q = await share.share(steward, p.id, 'https://cohabi.org', { fetchImpl });
  assert.equal(fetchImpl.calls.filter((c) => c.channelId === 'ch_fb').length, 2, 'one retry, then it rests');
  assert.equal(q.status, 'partly');
  assert.match(q.results.find((r) => r.channel === 'ch_fb').error, /require a type|requires a type/i);
});

test('a non-Facebook "requires a type" refusal is never retried with Facebook metadata (GPT r84 review)', async () => {
  const p = posts.create(steward, { text: 'Pinterest wants something else.' });
  const fetchImpl = fakeBuffer((input) => input.channelId === 'ch_x' ? refusal('Invalid post: Pinterest posts require a type.') : posted('bp_' + input.channelId));
  const q = await share.share(steward, p.id, 'https://cohabi.org', { fetchImpl });
  assert.equal(fetchImpl.calls.filter((c) => c.channelId === 'ch_x').length, 1, 'no retry for another network');
  assert.ok(!fetchImpl.calls.some((c) => c.metadata?.facebook), 'no call carried Facebook metadata');
});

test('the share links to the post itself and carries up to four of its pictures (2026-12-08)', async () => {
  const more = [1, 2, 3, 4, 5].map((i) => images.upload(steward, { data: png().toString('base64'), alt: `square ${i}` }).id);
  const p = posts.create(steward, { text: 'Five pictures.', images: more.slice(0, 4) });
  const q = share.request(steward, p.id, 'https://cohabi.org');
  assert.match(q.text, new RegExp(`https://cohabi\\.org/p/${p.id}$`), 'the post, not the profile');
  assert.doesNotMatch(q.text, /\/m\//);
  assert.deepEqual(q.images, more.slice(0, 4).map((id) => 'https://cohabi.org/images/' + id));
});

test('a video share carries its video to Buffer as assets [{ video: { url } }] (lost from Dec 8 to Dec 13: posts.get hands back the video as an object)', async () => {
  const v = videos.upload(steward, Buffer.from('fake mp4 bytes'), { type: 'video/mp4' });
  const p = posts.create(steward, { text: 'A video.', video: v.id });
  const fetchImpl = fakeBuffer(() => posted('bp_v'));
  const q = await share.share(steward, p.id, 'https://cohabi.org', { fetchImpl });
  assert.equal(q.video, 'https://cohabi.org/videos/' + v.id);
  for (const input of fetchImpl.calls) assert.deepEqual(input.assets, [{ video: { url: 'https://cohabi.org/videos/' + v.id } }]);
});
