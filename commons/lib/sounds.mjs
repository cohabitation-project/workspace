/**
 * sounds.mjs: free songs for videos (Geoffrey, 2026-12-07: "if there are songs we can use, like a library of songs we're
 * allowed to use, we can add those too"). Searches Freesound (the same library full Cohabitation Cut already uses for sound
 * effects) and copies a chosen piece into the member's own audio, with its maker, licence and page recorded.
 *
 * Only two licences are taken, because the Commons sells things and a post can be shared anywhere:
 *   Creative Commons 0 (no conditions) and Creative Commons Attribution (credit the maker).
 * "Attribution NonCommercial" and Sampling+ are refused, in the search filter AND again on each result's licence
 * address, so a mislabelled result can't slip through. The credit travels with the song into the finished video.
 *
 * Key: FREESOUND_API_KEY in the server .env (stays on the server). Tests point FREESOUND_API_URL at a stand-in.
 * Downloads use Freesound's high-quality MP3 preview, which needs only the key (the original file needs OAuth).
 */
import { CommonsError } from './core.mjs';
import * as audio from './audio.mjs';

const fail = (s, m) => { throw new CommonsError(s, m); };
const env = (k) => (process.env[k] || '').trim();
export const configured = () => !!env('FREESOUND_API_KEY');
const base = () => env('FREESOUND_API_URL') || 'https://freesound.org/apiv2';
const DAY = 24 * 3600_000;
const cache = new Map();     // query -> { at, hits }
const byId = new Map();      // freesound id -> hit
const searches = new Map();  // member id -> recent search times
export function resetCache() { cache.clear(); byId.clear(); searches.clear(); }

/** CC0 or CC BY (any version), judged on the licence ADDRESS. Everything else, including BY-NC, is no. */
export function licenceOf(url) {
  const u = String(url || '').toLowerCase();
  if (/creativecommons\.org\/publicdomain\/zero\//.test(u)) return { ok: true, name: 'CC0', needsCredit: false };
  if (/creativecommons\.org\/licenses\/by\/\d/.test(u)) return { ok: true, name: 'CC BY', needsCredit: true };
  return { ok: false };
}

const shape = (h) => {
  const lic = licenceOf(h.license);
  return { id: String(h.id), title: String(h.name || 'Untitled').replace(/\.(wav|mp3|aiff?|flac|ogg)$/i, '').slice(0, 120), by: String(h.username || 'Freesound member'),
    seconds: Number(h.duration) || null, page: h.url || null, licence: lic.ok ? lic.name : null, licence_url: h.license || null,
    preview: h.previews?.['preview-hq-mp3'] || null };
};
const pub = ({ preview, ...h }) => ({ ...h, listen: `/api/cut/sounds/${h.id}/listen` }); // our pages load media only from us, so the preview is passed through

async function api(pathname, params = {}) {
  if (!configured()) fail(503, "Free songs aren't connected yet (the Freesound key isn't on this server).");
  const u = new URL(`${base()}${pathname}`); u.searchParams.set('token', env('FREESOUND_API_KEY'));
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v));
  let r; try { r = await fetch(u, { signal: AbortSignal.timeout(15_000) }); } catch { fail(502, "Couldn't reach the free song library. Try again in a minute."); }
  if (r.status === 429) fail(429, 'The free song library is busy. Try again in a minute.');
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) fail(502, `The free song library said no (${r.status}).`);
  return j;
}
const FIELDS = 'id,name,username,license,duration,url,previews';

/** Search music (not sound effects) between 10 seconds and 5 minutes, CC0 or CC BY only. Cached 24 hours per query. */
export async function search(member, q) {
  if (!member) fail(401, 'Sign in to find songs.');
  const query = String(q || '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 100);
  if (query.length < 2) fail(400, 'Say what kind of song, e.g. "calm guitar" or "upbeat".');
  const now = Date.now(); const mine = (searches.get(member.id) || []).filter((t) => now - t < 60_000);
  if (mine.length >= 20) fail(429, '20 song searches a minute. Try again in a moment.');
  let c = cache.get(query);
  if (!c || now - c.at > DAY) {
    mine.push(now); searches.set(member.id, mine);
    const j = await api('/search/text/', { query, fields: FIELDS, page_size: 24, sort: 'score',
      filter: 'license:("Creative Commons 0" OR "Attribution") duration:[10 TO 300] tag:music' });
    c = { at: now, hits: (j.results || []).map(shape).filter((h) => h.licence && h.preview) };
    cache.set(query, c); for (const h of c.hits) byId.set(h.id, h);
  }
  return { query, source: 'Freesound', note: 'Free to use: CC0, or CC BY with the maker credited. The credit goes on your video.', hits: c.hits.map(pub) };
}

const allowedHost = (u) => /(^|\.)freesound\.org$/i.test(u.hostname) || (env('COMMONS_TEST_ASSETS') === '1' && u.hostname === '127.0.0.1');

const MAX_SONG_BYTES = 12 * 1024 * 1024;
/** Download a hit's MP3 preview from Freesound's own servers only (redirects checked by hand, at most 3). */
async function fetchPreview(h) {
  let u; try { u = new URL(h.preview); } catch { fail(502, 'The free song library sent an unreadable address.'); }
  if (!allowedHost(u)) fail(502, "That song is not on the library's own servers.");
  let r;
  for (let hop = 0; ; hop++) {
    try { r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(60_000) }); } catch { fail(502, "Couldn't download the song. Try again."); }
    if (r.status < 300 || r.status > 399) break;
    const loc = r.headers.get('location'); try { await r.body?.cancel(); } catch { /* nothing to read */ }
    if (!loc || hop >= 3) fail(502, 'The song download went round too many turns.');
    let next; try { next = new URL(loc, u); } catch { fail(502, 'The free song library sent an unreadable address.'); }
    if (!allowedHost(next)) fail(502, 'The song download was redirected off the library.');
    u = next;
  }
  if (!r.ok) fail(502, `The free song library answered ${r.status} for that song.`);
  const len = Number(r.headers.get('content-length') || 0); if (len > MAX_SONG_BYTES) fail(413, 'That song is too large.');
  const buf = Buffer.from(await r.arrayBuffer()); if (buf.length > MAX_SONG_BYTES) fail(413, 'That song is too large.');
  return buf;
}

/** Listen before choosing: the preview, passed through (only songs a search of ours returned, so only CC0 / CC BY). */
export async function listen(member, id) {
  if (!member) fail(401, 'Sign in to listen.');
  const h = byId.get(String(id || '').replace(/[^0-9]/g, '').slice(0, 20));
  if (!h || !h.licence || !h.preview) fail(404, 'Search for songs first, then listen.');
  return fetchPreview(h);
}

/** Copy one song into the member's audio, credited. Returns the audio item (with credit and licence). */
export async function importSound(member, id) {
  if (!member) fail(401, 'Sign in to use free songs.');
  const sid = String(id || '').replace(/[^0-9]/g, '').slice(0, 20); if (!sid) fail(400, 'Which song?');
  let h = byId.get(sid);
  if (!h) { h = shape(await api(`/sounds/${sid}/`, { fields: FIELDS })); byId.set(sid, h); }
  if (!h.licence) fail(403, "That song's licence doesn't allow use here. Pick another.");
  if (!h.preview) fail(404, 'That song has no file to use.');
  const buf = await fetchPreview(h);
  const credit = `Music: "${h.title}" by ${h.by} (Freesound, ${h.licence})`;
  return audio.upload(member, { data: buf, title: h.title, credit, license: `${h.licence} ${h.licence_url || ''}`.trim(), source: h.page || '' });
}
