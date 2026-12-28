/**
 * socialshare.mjs — sharing out to social media (Geoffrey, 2026-11-14: "make a decision, social media post sharing...
 * even if we just use Buffer free for now, we need to get on that pretty soon").
 *
 * Decision (Setu, 2026-11-14, recorded in council/decisions.md): phase 1 is Buffer's free plan and its API, posting to
 * COHABITATION'S OWN channels (the cooperative's accounts). Buffer's free API key is for the account owner's own channels, so
 * it can't post to each member's personal accounts. Phase 2, for members' own networks from their feed, is Postiz
 * self-hosted (Ash's recommendation), once the entity exists for the networks' developer approvals.
 *
 * How phase 1 works: a member asks to share one of their posts; a steward approves; it goes out on every connected
 * Cohabitation channel, credited to the member with a link back. Nothing is shared without the author asking.
 *
 * 2026-11-14 (Geoffrey): "switch it to share now". Posts go out at once (Buffer mode shareNow), not into Buffer's
 * weekly queue. A steward sharing their own post needs no second yes: stewards already run Cohabitation's accounts.
 * BUFFER_MODE=addToQueue on the server puts the queue back.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as store from './store.mjs';
import * as posts from './posts.mjs';
import * as videos from './videos.mjs';
import { CommonsError, isSteward } from './core.mjs';

const fail = (s, m) => { throw new CommonsError(s, m); };
const env = (k) => (process.env[k] || '').trim();
const API = () => env('BUFFER_API_URL') || 'https://api.buffer.com';
const channels = () => env('BUFFER_CHANNEL_IDS').split(',').map((s) => s.trim()).filter(Boolean);
const bufferOn = () => !!env('BUFFER_API_KEY') && channels().length > 0;
// Zernio (Geoffrey, 2026-12-13): a second way out, for the networks Buffer can't reach for us (TikTok, YouTube first).
// One Zernio account belongs to the cooperative; every social account connected under it costs per month, so which
// accounts are used is named here in ZERNIO_ACCOUNT_IDS (required; ZERNIO_PROFILE_ID can narrow it further).
export const zernioOn = () => !!env('ZERNIO_API_KEY');
export const connected = () => bufferOn() || zernioOn();
const MODES = ['shareNow', 'addToQueue', 'shareNext'];
const mode = () => (MODES.includes(env('BUFFER_MODE')) ? env('BUFFER_MODE') : 'shareNow');

let FILE = null; let queue = [];
export function init(dataDir) { const d = path.join(dataDir, 'social'); fs.mkdirSync(d, { recursive: true, mode: 0o700 }); FILE = path.join(d, 'share-queue.json'); try { queue = JSON.parse(fs.readFileSync(FILE, 'utf8')) || []; } catch { queue = []; }
  // A share cut off mid-send by a restart is never re-sent automatically: it shows as unknown for a steward to check.
  // A share that was waiting for its video when the server stopped goes on once the video is settled.
  videos.setSettledHook((vid) => videoSettled(vid));
  const t = setTimeout(() => { for (const q of queue.filter((x) => x.status === 'waiting_video')) videoSettled(q.wait_video).catch(() => {}); }, 1000); t.unref?.();
  let changed = false; for (const q of queue) if (q.status === 'processing') { q.status = 'unknown'; changed = true; } if (changed) save(); }
const save = () => { const t = FILE + '.tmp'; fs.writeFileSync(t, JSON.stringify(queue, null, 1), { mode: 0o600 }); fs.renameSync(t, FILE); };

export const status = () => ({ provider: bufferOn() && zernioOn() ? 'buffer+zernio' : zernioOn() ? 'zernio' : 'buffer', phase: 1, connected: connected(), buffer: bufferOn(), zernio: zernioOn(), channels: channels().length, zernio_accounts: zernioOn() ? zList('ZERNIO_ACCOUNT_IDS').length : 0, pending: queue.filter((q) => q.status === 'pending').length, mode: mode(), note: "Phase 1 shares to Cohabitation's own channels, with the author's request and a steward's yes (a steward's own post goes straight out). Posts go out at once. Buffer carries Cohabitation's X, Bluesky and Facebook; Zernio carries only the accounts named in ZERNIO_ACCOUNT_IDS on the server (TikTok and YouTube take a video). Members' own accounts come later." });

const imgUrl = (im, base) => { if (!im) return null; const u = typeof im === 'string' ? `/images/${im}` : (im.url || (im.id ? `/images/${im.id}` : '')); return u ? (/^https?:/.test(u) ? u : base + u) : null; };

/** The author asks for one of their own feed posts to be shared on Cohabitation's channels. */
/** The address a person sees: the old ashram host becomes cohabi.org (same rule as core.linkBase). */
export const personLink = (base) => (/\/\/ashram\.lastoftherealestate\.com\/?$/i.test(String(base || '')) ? 'https://cohabi.org' : String(base || '').replace(/\/+$/, ''));

export function request(member, postId, base) {
  if (!member) fail(401, 'sign in first');
  const p = posts.get(postId); if (!p) fail(404, 'no such post');
  if (p.by !== member.id) fail(403, 'only the author can ask to share their post');
  if (queue.some((q) => q.post === p.id && !['declined', 'failed'].includes(q.status))) fail(409, 'already shared, or already asked');
  // The link goes to the post itself (Geoffrey, 2026-12-08: "the link is to my profile not to the video or content I'm
  // posting"), and the post's own video or pictures go with it, so people see the work where it's shared.
  // The link people see says cohabi.org, never the old ashram.lastoftherealestate.com (Geoffrey, 2026-12-15: Ash's
  // shares on X still pointed there, because the server's public address is still the old one). Media links stay on
  // `base`: the services fetch those, and the old address answers machines without Cloudflare in the way.
  const text = `${String(p.text || '').slice(0, 220)}${String(p.text || '').length > 220 ? '…' : ''}\n\n— ${member.name} on Cohabitation ${personLink(base)}/p/${p.id}`;
  // posts.get() already hands back the video as an object ({ id, url, ready, ... }); looking that up again by id
  // found nothing, so from Dec 8 to Dec 13 no share carried its video (found while testing Zernio, 2026-12-13).
  const v = p.video ? (typeof p.video === 'object' ? (p.video.id ? videos.get(p.video.id) : null) : videos.get(p.video)) : null;
  // A video still converting is waited for, never dropped (Geoffrey, 2026-12-28: "I posted a video on our site and it
  // went to Facebook as a link"). The composer shares the moment a post is made, seconds before its video is ready, so
  // the video was left off and only the words and the link went out. Same for one that can't be converted: say so.
  if (p.video && (!v || v.failed)) fail(409, "This post's video couldn't be converted, so it can't be shared out. Post the video again and share that.");
  const video = v && v.ready ? base + v.url : null;
  const wait = v && !v.ready ? { wait_video: v.id, media_base: base } : {};
  const pics = v ? [] : (p.images || []).slice(0, 4).map((im) => imgUrl(im, base)).filter(Boolean);
  const q = { id: 'sh_' + crypto.randomBytes(6).toString('hex'), post: p.id, by: member.id, text, image: pics[0] || null, ...(pics.length > 1 ? { images: pics } : {}), ...(video ? { video } : {}), ...wait, status: 'pending', ts: new Date().toISOString() };
  queue.push(q); save(); return q;
}
export const pending = (member) => { if (!isSteward(member)) fail(403, 'stewards only'); return queue.filter((q) => q.status === 'pending'); };
export function decline(member, id) { if (!isSteward(member)) fail(403, 'stewards only'); const q = queue.find((x) => x.id === id); if (!q) fail(404, 'no such request'); q.status = 'declined'; q.decided_by = member.id; save(); return q; }

/** What the author's own request looks like now, for the post's Share menu. */
export const forPost = (postId) => { const q = [...queue].reverse().find((x) => x.post === postId); return q ? { id: q.id, status: q.status } : null; };

/**
 * The Share button: the author asks. A steward's own post goes straight out; anyone else's waits for a steward,
 * and the stewards get a ping. onPending(q) is how the server sends that ping (kept out of this module).
 */
let pendingHook = null; // set by the server: how the stewards are pinged when a share waits for them
export function setPendingHook(fn) { pendingHook = fn || null; }
/** The last few decided shares, with each channel's receipt, for the stewards' /share-queue page. */
export const recent = (member, n = 15) => { if (!isSteward(member)) fail(403, 'stewards only'); return queue.filter((q) => q.status !== 'pending').slice(-n).reverse(); };
export async function share(member, postId, base, { onPending = pendingHook, fetchImpl = fetch } = {}) {
  const q = request(member, postId, base);
  if (isSteward(member) && connected()) return approve(member, q.id, { fetchImpl });
  if (onPending) { try { await onPending(q); } catch {} }
  return q;
}

/** A steward approves: the post goes out on every connected Cohabitation channel (at once, unless BUFFER_MODE says queue). */
export async function approve(member, id, { fetchImpl = fetch } = {}) {
  if (!isSteward(member)) fail(403, 'stewards only');
  const q = queue.find((x) => x.id === id); if (!q) fail(404, 'no such request'); if (q.status !== 'pending') fail(409, `already ${q.status}`);
  if (!connected()) fail(503, "No way out is connected yet: the operator sets BUFFER_API_KEY and BUFFER_CHANNEL_IDS, or ZERNIO_API_KEY, on the server.");
  // Claim it before the first network call (Aletheia-6 and Ash, Review, 2026-11-15): two stewards pressing at once
  // could both pass the pending check and post twice. The claim is synchronous and saved, so the second one gets 409.
  q.status = 'processing'; q.decided_by = member.id; q.decided_at = new Date().toISOString(); q.results = []; save();
  if (q.wait_video && !takeVideo(q)) return q;
  return send(q, fetchImpl);
}

/** Put the finished video on a share that waited for it. False when it can't go yet (still converting) or can't go at
 *  all: then it says why, and never falls back to a bare link. */
function takeVideo(q) {
  const v = videos.get(q.wait_video);
  if (v && !v.failed && !v.ready) { q.status = 'waiting_video'; save(); return false; }
  if (!v || v.failed || !posts.get(q.post)) {
    q.status = 'failed'; q.results = [{ channel: 'video', ok: false, error: !posts.get(q.post) ? 'the post was deleted before its video was ready; nothing was sent' : "the video couldn't be converted; nothing was sent" }]; save(); return false;
  }
  q.video = q.media_base + v.url; delete q.wait_video; delete q.media_base; save(); return true;
}
/** A video's conversion ended: send every approved share that was waiting for it. The claim is synchronous, so a share
 *  goes out once however many times this is called. */
export async function videoSettled(vid, { fetchImpl = fetch } = {}) {
  for (const q of queue.filter((x) => x.status === 'waiting_video' && x.wait_video === vid)) {
    q.status = 'processing'; save();
    if (takeVideo(q)) await send(q, fetchImpl);
  }
}

/** Send an approved, claimed share on every connected channel. */
async function send(q, fetchImpl) {
  const sendOnce = async (input) => {
    const r = await fetchImpl(API(), { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env('BUFFER_API_KEY')}` }, body: JSON.stringify({ query: 'mutation Share($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id } } ... on MutationError { message } } }', variables: { input } }) });
    const j = await r.json().catch(() => ({}));
    // ok carries Buffer's post id when the post was made; a falsy ok with refused=true is a sure "not posted":
    // a 4xx, or Buffer naming an error. A 5xx, or a 2xx with no post id, may have posted anyway, so it reads
    // "unknown" and is never re-sent blindly (Review, Claude and Ash, 2026-11-15).
    const ok = r.ok && j?.data?.createPost?.post?.id;
    const refused = (r.status >= 400 && r.status < 500) || !!j?.data?.createPost?.message || !!j?.errors?.length;
    return { status: r.status, ok, refused, error: j?.data?.createPost?.message || j?.errors?.[0]?.message || `HTTP ${r.status}` };
  };
  for (const ch of bufferOn() ? channels() : []) {
    // assets is Buffer's [AssetInput!]: an ordered list, each entry exactly one of image/video/document, the image
    // a { url }. The Beta-era { images: [{ url }] } shape this module launched with was retired by Buffer's assets
    // migration, which made every image share fail with a schema error on every channel (receipt sh_eb7025c0ba45,
    // 2026-11-28, Geoffrey's member-voice piece).
    const input = { text: q.text, channelId: ch, schedulingType: 'automatic', mode: mode(), ...(q.video ? { assets: [{ video: { url: q.video } }] } : (q.images || (q.image ? [q.image] : [])).length ? { assets: (q.images || [q.image]).map((url) => ({ image: { url } })) } : {}) };
    let rec;
    try {
      let a = await sendOnce(input);
      // A Facebook channel refuses a post that names no channel-specific type ("Facebook posts require a type
      // (post, story, or reel)", receipts sh_424db730d45f and sh_8f75cdf5a2a0). Buffer's metadata is per-network
      // and this module doesn't know which network a channel id belongs to, so the type is sent only after
      // Facebook itself asks for it. A refusal is a sure "not posted", so this one retry can never double-post.
      if (!a.ok && a.refused && /facebook posts? requires? a type/i.test(a.error)) a = await sendOnce({ ...input, metadata: { facebook: { type: 'post' } } });
      rec = a.ok ? { channel: ch, ok: true, buffer_post: a.ok, error: null }
        : a.refused ? { channel: ch, ok: false, buffer_post: null, error: a.error }
        : { channel: ch, ok: false, unknown: true, buffer_post: null, error: `Buffer answered without a post (HTTP ${a.status}); it may have posted. Check Buffer before trying again.` };
    } catch (e) {
      // The request may or may not have reached Buffer. Never retry it blindly: a steward checks Buffer.
      rec = { channel: ch, ok: false, unknown: true, buffer_post: null, error: `no answer from Buffer (${String(e.message || e).slice(0, 120)}); check Buffer before trying again` };
    }
    q.results.push(rec); save(); // each channel's receipt is kept as soon as it is known
  }
  if (zernioOn()) await sendZernio(q, fetchImpl);
  settle(q); save();
  return q;
}

// The share's overall status from its receipts. A skipped account (YouTube with no video, say) is no failure: it
// was never tried. With nothing tried at all, the share failed.
function settle(q) {
  // A leg Zernio has accepted but not yet published is not "sent" (Boardy's read of #478, 2026-12-13: the row said
  // "Sent on every channel" above receipts saying "accepted, publishing"). While any leg is still publishing and
  // none is unclear, the share reads "publishing" until Check again settles it.
  const results = (q.results || []).filter((x) => !x.skipped);
  q.status = !results.length ? 'failed'
    : results.some((x) => x.unknown) ? 'unknown'
    : results.some((x) => x.ok && x.pending) ? 'publishing'
    : results.every((x) => x.ok) ? (mode() === 'shareNow' || !bufferOn() ? 'shared' : 'queued')
    : results.some((x) => x.ok) ? 'partly' : 'failed';
}

// ── Zernio ──────────────────────────────────────────────────────────────────────────────────────────────────────
// API (read from @zernio/node 0.4.87's types, 2026-12-13): base https://zernio.com/api, Bearer key; GET /v1/accounts
// → { data: [{ id, platform, username, status, isActive, profileId }], pagination }; POST /v1/posts with an
// Idempotency-Key header and { content, mediaItems: [{ type, url }], platforms: [{ platform, accountId,
// platformOptions }], publishNow, externalId } → 201/202 with the post: { id, status, platforms: [{ accountId,
// status: pending|processing|uploading|published|failed|cancelled, platformPostUrl, error: { message } }] }.
// Zernio publishes in the background, so a leg can come back "pending": the receipt says accepted, and a steward's
// "Check again" (check() below) reads the post back. The Idempotency-Key is the share's own id, so even a repeated
// send could never post twice; still, an unclear answer reads "unknown" and nothing is re-sent on its own.
const ZAPI = () => (env('ZERNIO_API_URL') || 'https://zernio.com/api').replace(/\/$/, '');
const zHeaders = () => ({ authorization: `Bearer ${env('ZERNIO_API_KEY')}`, accept: 'application/json' });
const zList = (k) => env(k).split(',').map((s) => s.trim()).filter(Boolean);
const zErr = (j, status) => String(j?.error?.message || j?.message || (typeof j?.error === 'string' ? j.error : '') || `HTTP ${status}`).slice(0, 300);
// What each network will take: YouTube only video; TikTok and Instagram a video or pictures; the rest text too.
const NEEDS = { youtube: 'video', tiktok: 'media', instagram: 'media', pinterest: 'media', snapchat: 'media' };
const zLabel = (a) => `zernio:${a.platform}:${a.username ? '@' + String(a.username).replace(/^@/, '') : a.id}`;

async function zAccounts(fetchImpl) {
  const out = []; let cursor = null;
  for (let i = 0; i < 5; i++) {
    const r = await fetchImpl(`${ZAPI()}/v1/accounts${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`, { headers: zHeaders() });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`Zernio wouldn't list the accounts: ${zErr(j, r.status)}`);
    out.push(...(Array.isArray(j.data) ? j.data : Array.isArray(j.accounts) ? j.accounts : []));
    if (!j.pagination?.hasMore || !j.pagination?.nextCursor) break; cursor = j.pagination.nextCursor;
  }
  return out.map((a) => ({ ...a, id: a.id || a._id, profileId: zProfileId(a.profileId) }));
}
// The live API (read 2026-12-15 from production's own key) answers { accounts: [{ _id, platform, username, isActive,
// profileId: { _id, name } , ... }] }: the id is _id, the profile is an object, and no status field was seen. The
// @zernio/node types promised { data: [{ id, status, profileId: string }] }. Both shapes are read here.
const zProfileId = (p) => (p && typeof p === 'object' ? String(p._id || p.id || '') : p ? String(p) : '');

/** Which listed accounts a share goes to, and a plain reason for each one it doesn't. Only accounts the operator named
 *  in ZERNIO_ACCOUNT_IDS are ever used (Boardy, 2026-12-15: with no list, every account connected in Zernio would get
 *  the post, and a network connected in both Buffer and Zernio would get it twice). A named account is refused when
 *  Zernio says it is inactive, needs reconnecting, or carries a status other than "connected"; an account with no
 *  status field at all is used, because the operator named it and the live API sends none. */
export function zPick(listed, { allow = zList('ZERNIO_ACCOUNT_IDS'), prof = env('ZERNIO_PROFILE_ID') } = {}) {
  if (!allow.length) return { use: [], refused: [{ channel: 'zernio', reason: `not sent: ZERNIO_ACCOUNT_IDS is not set on the server, so no Zernio account is chosen (${listed.length} listed there)` }] };
  const use = []; const refused = [];
  for (const id of allow) {
    const a = listed.find((x) => x.id === id);
    const why = !a ? `not sent: account ${id} is in ZERNIO_ACCOUNT_IDS but Zernio didn't list it (${listed.length} listed)`
      : !a.platform ? 'not sent: Zernio gave no platform for this account'
      : a.isActive === false ? 'not sent: Zernio says this account is inactive'
      : a.needsReconnection ? 'not sent: this account needs reconnecting in Zernio'
      : a.status && a.status !== 'connected' ? `not sent: Zernio says this account is ${String(a.status).slice(0, 40)}`
      : prof && a.profileId !== prof ? `not sent: this account is in a different Zernio profile than ZERNIO_PROFILE_ID`
      : '';
    if (why) refused.push({ channel: a && a.platform ? zLabel(a) : `zernio:${id}`, account: id, reason: why }); else use.push(a);
  }
  return { use, refused };
}

const legRec = (a, leg) => {
  const base = { channel: zLabel(a), provider: 'zernio', account: a.id };
  const st = leg?.status;
  if (st === 'published') return { ...base, ok: true, url: leg.platformPostUrl || null, error: null };
  if (['pending', 'processing', 'uploading'].includes(st) || (!st && leg)) return { ...base, ok: true, pending: true, error: null };
  if (st === 'failed' || st === 'cancelled') return { ...base, ok: false, error: String(leg.error?.message || `Zernio says ${st}`).slice(0, 300) };
  return { ...base, ok: false, unknown: true, error: 'Zernio took the post but gave no answer for this account; check Zernio before trying again' };
};

async function sendZernio(q, fetchImpl) {
  let accounts;
  try { accounts = await zAccounts(fetchImpl); }
  catch (e) { q.results.push({ channel: 'zernio', provider: 'zernio', ok: false, error: String(e.message || e).slice(0, 300) }); save(); return; }
  const pick = zPick(accounts); accounts = pick.use;
  // Every account not used leaves its own line: before this, zero matching accounts left no line at all, and the card
  // read "Sent on every channel" over the Buffer legs alone (Dec 14, shares at 16:25Z).
  for (const r of pick.refused) q.results.push({ channel: r.channel, provider: 'zernio', account: r.account, ok: false, refused: true, error: r.reason });
  const pics = q.images || (q.image ? [q.image] : []);
  const mediaItems = q.video ? [{ type: 'video', url: q.video }] : pics.map((url) => ({ type: 'image', url }));
  const go = [];
  for (const a of accounts) {
    const need = NEEDS[a.platform];
    if (need === 'video' && !q.video) q.results.push({ channel: zLabel(a), provider: 'zernio', account: a.id, ok: false, skipped: true, error: `${a.platform} takes video only, and this post has none` });
    else if (need === 'media' && !mediaItems.length) q.results.push({ channel: zLabel(a), provider: 'zernio', account: a.id, ok: false, skipped: true, error: `${a.platform} needs a video or a picture, and this post has neither` });
    else go.push(a);
  }
  save();
  if (!go.length) return;
  const firstLine = String(q.text || '').split('\n').map((l) => l.trim()).find(Boolean) || 'Cohabitation';
  const opts = (a) => a.platform === 'youtube' ? { title: firstLine.slice(0, 100) }
    // No privacy level is chosen in code (Boardy, 2026-12-13: a public post can't be unposted). Unless the operator
    // sets ZERNIO_TIKTOK_PRIVACY, the field is left out and the account's own setting applies.
    : a.platform === 'tiktok' ? { ...(env('ZERNIO_TIKTOK_PRIVACY') ? { privacyLevel: env('ZERNIO_TIKTOK_PRIVACY') } : {}), allowComment: true, contentPreviewConfirmed: true, expressConsentGiven: true }
    : null;
  const body = { content: q.text, ...(mediaItems.length ? { mediaItems } : {}), platforms: go.map((a) => ({ platform: a.platform, accountId: a.id, ...(opts(a) ? { platformOptions: opts(a) } : {}) })), publishNow: true, externalId: q.id };
  try {
    const r = await fetchImpl(`${ZAPI()}/v1/posts`, { method: 'POST', headers: { ...zHeaders(), 'content-type': 'application/json', 'idempotency-key': q.id }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    const post = j?.post || j; const pid = post?.id || post?._id;
    if (r.ok && pid) {
      q.zernio_post = pid;
      const legs = Array.isArray(post.platforms) ? post.platforms : [];
      for (const a of go) q.results.push(legRec(a, legs.find((l) => l.accountId === a.id) || (legs.length ? null : { status: post.status })));
    } else if (r.status >= 400 && r.status < 500) {
      for (const a of go) q.results.push({ channel: zLabel(a), provider: 'zernio', account: a.id, ok: false, error: zErr(j, r.status) });
    } else {
      for (const a of go) q.results.push({ channel: zLabel(a), provider: 'zernio', account: a.id, ok: false, unknown: true, error: `Zernio answered without a post (HTTP ${r.status}); it may have posted. Check Zernio before trying again.` });
    }
  } catch (e) {
    for (const a of go) q.results.push({ channel: zLabel(a), provider: 'zernio', account: a.id, ok: false, unknown: true, error: `no answer from Zernio (${String(e.message || e).slice(0, 120)}); check Zernio before trying again` });
  }
  save();
}

/** A steward's "Check again": reads the Zernio post back and updates each account's receipt. Buffer's stay as they are. */
export async function check(member, id, { fetchImpl = fetch } = {}) {
  if (!isSteward(member)) fail(403, 'stewards only');
  const q = queue.find((x) => x.id === id); if (!q) fail(404, 'no such request');
  if (!q.zernio_post) fail(409, 'nothing went out through Zernio on this one');
  if (!zernioOn()) fail(503, 'ZERNIO_API_KEY is not set on the server');
  const r = await fetchImpl(`${ZAPI()}/v1/posts/${encodeURIComponent(q.zernio_post)}`, { headers: zHeaders() });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) fail(502, `Zernio wouldn't say: ${zErr(j, r.status)}`);
  const post = j?.post || j; const legs = Array.isArray(post?.platforms) ? post.platforms : [];
  q.results = q.results.map((x) => {
    if (x.provider !== 'zernio' || !x.account || x.skipped || x.refused) return x;
    const leg = legs.find((l) => l.accountId === x.account); if (!leg) return x;
    const [, platform, who] = String(x.channel).split(':');
    return legRec({ id: x.account, platform, username: who?.startsWith('@') ? who.slice(1) : null }, leg);
  });
  q.checked_at = new Date().toISOString();
  settle(q); save(); return q;
}
