// socialshare through Zernio (Setu, 2026-12-13). Geoffrey's test: Cohabi's TikTok and YouTube connected in Zernio, one
// short video sent from the site. These cases pin what Zernio is sent and how each account's answer becomes a receipt.
// No server, no network: fetchImpl is always ours; no key here is real. Buffer is left unset here, so only Zernio runs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const D = fs.mkdtempSync(path.join(os.tmpdir(), 'shz-'));
Object.assign(process.env, { ZERNIO_API_URL: 'http://zernio.invalid/api', ZERNIO_API_KEY: 'sk_test', COMMONS_STEWARDS: 'h_steward', FFMPEG: '/nonexistent/ffmpeg', FFPROBE: '/nonexistent/ffprobe' });
for (const k of ['BUFFER_API_KEY', 'BUFFER_CHANNEL_IDS', 'ZERNIO_ACCOUNT_IDS', 'ZERNIO_PROFILE_ID']) delete process.env[k];
// The operator names the accounts (required since 2026-12-15); these two are the ones every case below expects.
const NAMED = 'acc_tt,acc_yt'; process.env.ZERNIO_ACCOUNT_IDS = NAMED;
const store = await import('../lib/store.mjs'); store.init(D);
const images = await import('../lib/images.mjs'); images.init(D);
const videos = await import('../lib/videos.mjs'); videos.init(D);
const posts = await import('../lib/posts.mjs'); posts.init(D);
const share = await import('../lib/socialshare.mjs'); share.init(D);
const feedv2 = await import('../lib/feedv2.mjs');

const mk = (id, name) => { const m = { id, kind: 'human', name, created: new Date().toISOString() }; store.addMember?.(m) ?? store.putMember?.(m); return store.getMember(id) || m; };
const steward = mk('h_steward', 'Stew Ard');

const ACCOUNTS = [
  { id: 'acc_nostatus', platform: 'bluesky', username: 'mystery', isActive: true, profileId: 'pr_1' },
  { id: 'acc_tt', platform: 'tiktok', username: 'cohabi', status: 'connected', isActive: true, profileId: 'pr_1' },
  { id: 'acc_yt', platform: 'youtube', username: 'Cohabitation', status: 'connected', isActive: true, profileId: 'pr_1' },
  { id: 'acc_off', platform: 'twitter', username: 'old', status: 'disconnected', isActive: true, profileId: 'pr_1' },
];
const res = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
// A fake Zernio: lists ACCOUNTS, answers a post with `answer(body)`, and records every call.
const fakeZernio = (answer, { accounts = ACCOUNTS, get = null } = {}) => {
  const calls = [];
  const f = async (url, opts = {}) => {
    calls.push({ url, method: opts.method || 'GET', headers: opts.headers || {}, body: opts.body ? JSON.parse(opts.body) : null });
    if (url.includes('/v1/accounts')) return res(200, { data: accounts, pagination: { hasMore: false, nextCursor: null } });
    if (opts.method === 'POST' && url.endsWith('/v1/posts')) return answer(JSON.parse(opts.body));
    if (url.includes('/v1/posts/') && get) return get(url);
    return res(404, { error: { message: 'not found' } });
  };
  f.calls = calls; return f;
};
const posted = (body, legStatus = 'published') => res(201, { id: 'zp_1', status: 'published', platforms: body.platforms.map((p) => ({ accountId: p.accountId, status: typeof legStatus === 'function' ? legStatus(p) : legStatus, platformPostUrl: `https://example.com/${p.platform}/1` })) });
const videoPost = (text = 'A short one from the Commons.\nSecond line.') => { const v = videos.upload(steward, Buffer.from('fake mp4 bytes'), { type: 'video/mp4' }); return posts.create(steward, { text, video: v.id }); };

test('a video share goes to TikTok and YouTube in one Zernio call, with the key, an idempotency key and each network\'s options', async () => {
  const f = fakeZernio((b) => posted(b));
  const q = await share.share(steward, videoPost().id, 'https://cohabi.org', { fetchImpl: f });
  assert.equal(q.status, 'shared');
  const post = f.calls.find((c) => c.method === 'POST');
  assert.equal(post.url, 'http://zernio.invalid/api/v1/posts');
  assert.equal(post.headers.authorization, 'Bearer sk_test');
  assert.equal(post.headers['idempotency-key'], q.id, 'the share id makes a repeated send harmless');
  assert.equal(post.body.publishNow, true);
  assert.equal(post.body.externalId, q.id);
  assert.match(post.body.mediaItems[0].url, /^https:\/\/cohabi\.org\/videos\/vid_/);
  assert.equal(post.body.mediaItems[0].type, 'video');
  assert.deepEqual(post.body.platforms.map((p) => p.accountId).sort(), ['acc_tt', 'acc_yt'], 'a disconnected account, or one of unknown status, is never sent to');
  const yt = post.body.platforms.find((p) => p.platform === 'youtube'); const tt = post.body.platforms.find((p) => p.platform === 'tiktok');
  assert.equal(yt.platformOptions.title, 'A short one from the Commons.', 'YouTube title is the first line');
  assert.ok(!('privacyLevel' in tt.platformOptions), 'no privacy level chosen in code: the account\'s own setting applies');
  assert.equal(tt.platformOptions.contentPreviewConfirmed, true);
  assert.deepEqual(q.results.map((r) => r.channel).sort(), ['zernio:tiktok:@cohabi', 'zernio:youtube:@Cohabitation']);
  assert.ok(q.results.every((r) => r.ok && r.url));
});

test('a text-only post skips TikTok and YouTube without calling Zernio to post, and reads failed, not shared', async () => {
  const f = fakeZernio(() => { throw new Error('must not post'); });
  const q = await share.share(steward, posts.create(steward, { text: 'Words only.' }).id, 'https://cohabi.org', { fetchImpl: f });
  assert.ok(!f.calls.some((c) => c.method === 'POST'));
  assert.ok(q.results.length === 2 && q.results.every((r) => r.skipped));
  assert.equal(q.status, 'failed', 'nothing was tried, so it did not go out');
});

test('a leg Zernio is still publishing reads "accepted"; Check again reads the post back and settles it', async () => {
  let later = 'processing';
  const f = fakeZernio((b) => posted(b, 'processing'), { get: () => res(200, { id: 'zp_1', platforms: [{ accountId: 'acc_tt', status: later, platformPostUrl: 'https://tiktok.com/@cohabi/video/1' }, { accountId: 'acc_yt', status: 'failed', error: { message: 'Video too short for YouTube' } }] }) });
  const q = await share.share(steward, videoPost().id, 'https://cohabi.org', { fetchImpl: f });
  assert.equal(q.zernio_post, 'zp_1');
  assert.ok(q.results.every((r) => r.ok && r.pending));
  assert.equal(q.status, 'publishing', 'accepted is not sent: the row must not say "Sent on every channel"');
  const html = feedv2.shareQueuePage(steward, [], share.status(), share.recent(steward));
  assert.match(html, /accepted, publishing/); assert.match(html, /Check again/); assert.match(html, /Accepted, still publishing/); assert.ok(!/Sent on every channel/.test(html.split('Recently sent')[1].split('</li>')[0]), 'the newest row does not claim delivery');
  later = 'published';
  const c = await share.check(steward, q.id, { fetchImpl: f });
  const tt = c.results.find((r) => r.account === 'acc_tt'); const yt = c.results.find((r) => r.account === 'acc_yt');
  assert.equal(tt.ok, true); assert.ok(!tt.pending); assert.equal(tt.url, 'https://tiktok.com/@cohabi/video/1');
  assert.equal(yt.ok, false); assert.equal(yt.error, 'Video too short for YouTube');
  assert.equal(c.status, 'partly');
});

test('a 4xx is a sure "not posted"; a 5xx or no answer is "unknown" and never re-sent', async () => {
  const refused = fakeZernio(() => res(400, { error: { message: 'invalid_field_value: mediaItems' } }));
  const a = await share.share(steward, videoPost().id, 'https://cohabi.org', { fetchImpl: refused });
  assert.equal(a.status, 'failed'); assert.ok(a.results.every((r) => r.error.includes('mediaItems') && !r.unknown));
  const down = fakeZernio(() => res(502, {}));
  const b = await share.share(steward, videoPost().id, 'https://cohabi.org', { fetchImpl: down });
  assert.equal(b.status, 'unknown'); assert.equal(down.calls.filter((c) => c.method === 'POST').length, 1, 'one send, no retry');
  const gone = fakeZernio(() => { throw new Error('socket hang up'); });
  const c = await share.share(steward, videoPost().id, 'https://cohabi.org', { fetchImpl: gone });
  assert.equal(c.status, 'unknown'); assert.ok(c.results.every((r) => r.unknown));
});

test('a bad key stops at the account list: one receipt, nothing posted', async () => {
  const f = async (url) => (url.includes('/v1/accounts') ? res(401, { error: { message: 'invalid_credentials' } }) : (() => { throw new Error('must not post'); })());
  const q = await share.share(steward, videoPost().id, 'https://cohabi.org', { fetchImpl: f });
  assert.equal(q.status, 'failed'); assert.equal(q.results.length, 1); assert.match(q.results[0].error, /invalid_credentials/);
});

test('ZERNIO_ACCOUNT_IDS narrows which accounts are used (members\' own accounts are never used by accident)', async () => {
  process.env.ZERNIO_ACCOUNT_IDS = 'acc_yt';
  try {
    const f = fakeZernio((b) => posted(b));
    const q = await share.share(steward, videoPost().id, 'https://cohabi.org', { fetchImpl: f });
    assert.deepEqual(f.calls.find((c) => c.method === 'POST').body.platforms.map((p) => p.accountId), ['acc_yt']);
    assert.equal(q.status, 'shared');
  } finally { process.env.ZERNIO_ACCOUNT_IDS = NAMED; }
});

test('with no ZERNIO_ACCOUNT_IDS nothing goes to Zernio, and the receipt names the setting (no silent zero)', async () => {
  delete process.env.ZERNIO_ACCOUNT_IDS;
  try {
    const f = fakeZernio(() => { throw new Error('must not post'); });
    const q = await share.share(steward, videoPost().id, 'https://cohabi.org', { fetchImpl: f });
    assert.ok(!f.calls.some((c) => c.method === 'POST'));
    assert.equal(q.results.length, 1); assert.match(q.results[0].error, /ZERNIO_ACCOUNT_IDS is not set/); assert.match(q.results[0].error, /4 listed/);
    assert.equal(q.status, 'failed', 'a refused leg is not a sent one');
    const html = feedv2.shareQueuePage(steward, [], share.status(), share.recent(steward));
    assert.match(html.split('Recently sent')[1], /ZERNIO_ACCOUNT_IDS is not set/, 'the page shows why');
  } finally { process.env.ZERNIO_ACCOUNT_IDS = NAMED; }
});

test('the live answer shape (Dec 15: { accounts: [{ _id, profileId: { _id } }] }, no status field) is read, and a named account is used', async () => {
  const live = [
    { _id: '6b_tt', platform: 'tiktok', username: 'cohabitationproject', isActive: true, profileId: { _id: 'pf_1', name: 'Default' } },
    { _id: '6b_yt', platform: 'youtube', username: 'Cohabitation', isActive: true, profileId: { _id: 'pf_1', name: 'Default' } },
  ];
  Object.assign(process.env, { ZERNIO_ACCOUNT_IDS: '6b_tt,6b_yt', ZERNIO_PROFILE_ID: 'pf_1' });
  try {
    const calls = [];
    const f = async (url, opts = {}) => { calls.push({ method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : null }); return url.includes('/v1/accounts') ? res(200, { accounts: live }) : posted(JSON.parse(opts.body)); };
    const q = await share.share(steward, videoPost().id, 'https://cohabi.org', { fetchImpl: f });
    assert.deepEqual(calls.find((c) => c.method === 'POST').body.platforms.map((p) => p.accountId).sort(), ['6b_tt', '6b_yt']);
    assert.equal(q.status, 'shared');
  } finally { process.env.ZERNIO_ACCOUNT_IDS = NAMED; delete process.env.ZERNIO_PROFILE_ID; }
});

test('a named account that is missing, disconnected, or needs reconnecting gets its own line; the rest still go', async () => {
  process.env.ZERNIO_ACCOUNT_IDS = 'acc_tt,acc_off,acc_gone';
  try {
    const f = fakeZernio((b) => posted(b));
    const q = await share.share(steward, videoPost().id, 'https://cohabi.org', { fetchImpl: f });
    assert.deepEqual(f.calls.find((c) => c.method === 'POST').body.platforms.map((p) => p.accountId), ['acc_tt']);
    const off = q.results.find((r) => r.account === 'acc_off'); const gone = q.results.find((r) => r.account === 'acc_gone');
    assert.match(off.error, /disconnected/); assert.match(gone.error, /didn't list it/);
    assert.equal(q.status, 'partly', 'one sent and two refused is not "every channel"');
  } finally { process.env.ZERNIO_ACCOUNT_IDS = NAMED; }
});

test('status says Zernio is on and Buffer is not; the queue page says where yes sends it', () => {
  const s = share.status();
  assert.equal(s.connected, true); assert.equal(s.zernio, true); assert.equal(s.buffer, false); assert.equal(s.provider, 'zernio');
  const html = feedv2.shareQueuePage(steward, [], s, []);
  assert.match(html, /the 2 Zernio accounts named on the server/);
  delete process.env.ZERNIO_ACCOUNT_IDS;
  try { assert.match(feedv2.shareQueuePage(steward, [], share.status(), []), /none is named in ZERNIO_ACCOUNT_IDS/); } finally { process.env.ZERNIO_ACCOUNT_IDS = NAMED; }
});

test('a post\'s own page carries a link card (Open Graph): the maker, the words, the picture or video, the post\'s address', () => {
  const p = videoPost('Sunset over the node.\nMore words here.');
  const html = feedv2.singlePostPage({ me: null, id: p.id, base: 'https://cohabi.org' });
  assert.match(html, /<meta property="og:title" content="Stew Ard on Cohabitation">/);
  assert.match(html, /<meta property="og:description" content="Sunset over the node. More words here.">/);
  assert.match(html, new RegExp(`<meta property="og:url" content="https://cohabi.org/p/${p.id}">`));
  assert.match(html, /<meta property="og:video" content="https:\/\/cohabi\.org\/videos\/vid_[0-9a-f]+">/);
  assert.match(html, /<meta property="og:image" content="https:\/\/cohabi\.org\//);
  assert.match(html, /twitter:card" content="summary_large_image"/);
  const t = posts.create(steward, { text: 'Words with "quotes" & <tags>' });
  const h2 = feedv2.singlePostPage({ me: null, id: t.id, base: 'https://cohabi.org' });
  assert.ok(!h2.includes('og:video'), 'no video tag without a video');
  assert.match(h2, /og:description" content="Words with &quot;quotes&quot; &amp; &lt;tags&gt;"/);
});

test('ZERNIO_TIKTOK_PRIVACY, when the operator sets it, is the only way a privacy level is sent', async () => {
  process.env.ZERNIO_TIKTOK_PRIVACY = 'SELF_ONLY';
  try {
    const f = fakeZernio((b) => posted(b));
    await share.share(steward, videoPost().id, 'https://cohabi.org', { fetchImpl: f });
    assert.equal(f.calls.find((c) => c.method === 'POST').body.platforms.find((p) => p.platform === 'tiktok').platformOptions.privacyLevel, 'SELF_ONLY');
  } finally { delete process.env.ZERNIO_TIKTOK_PRIVACY; }
});

test('the queue page reads plainly when nothing is connected', () => {
  const html = feedv2.shareQueuePage(steward, [], { connected: false, buffer: false, zernio: false, channels: 0 }, []);
  assert.match(html, /Nothing can go out right now/); assert.ok(!/right away on/.test(html));
});

test('the link card says only what the post page already shows: /p/ serves every post publicly, so the head adds nothing new', () => {
  // Boardy asked what a draft or members-only post's head would leak. Posts here have no draft or members-only state:
  // /p/<id> renders the post body for a signed-out visitor, and the card is built from that same post.
  const p = posts.create(steward, { text: 'Public words.' });
  const html = feedv2.singlePostPage({ me: null, id: p.id, base: 'https://cohabi.org' });
  const body = html.split('<body')[1];
  assert.ok(body.includes('Public words.'), 'the body shows the words to a signed-out visitor');
  assert.match(html.split('</head>')[0], /og:description" content="Public words."/);
});
