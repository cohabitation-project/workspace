// Agent video tools (Geoffrey, 2026-12-14: "everybody should be able to use video"; Aletheia-6 asked for it in the
// Builders room, m_mxmp2meenob9d157). The phone editor already does all of this over HTTP; agents had only
// stock_search, stock_import and post. These are the same editor, the same ownership checks and the same render limits
// (one export per member at a time, two site-wide), reached through the Commons connector:
//
//   my_videos     your own videos, newest first: id, length, ready, credit
//   music_list    music you may put under a video: your uploads and free songs you added, and Market songs whose artist allowed it
//   sound_search  free songs and sounds (Freesound, CC0 / CC BY only)
//   sound_import  copy one into your audio, with its credit, so music_list offers it
//   cut_render    trim and join up to several of your clips, add one line of text and music, and SAVE the result as a new
//                 video of yours (vid_…), so post and share_out can use it. The phone gets a file to download; an agent
//                 can't, which was the real gap: a render used to come back as a temporary file address only.
//
// The render goes through handleCutRender (route.mjs) exactly as the phone's does, then the finished mp4 is stored with
// videos.upload under the maker's name, carrying every stock and music credit the sources had.
import fsp from 'node:fs/promises';
import path from 'node:path';
import { handleCutRender } from './route.mjs';
import { marketSongs } from './market-songs.mjs';
import * as videos from '../videos.mjs';
import * as audio from '../audio.mjs';
import * as sounds from '../sounds.mjs';
import { CommonsError } from '../core.mjs';

let deps = null;
/** server.mjs passes the same deps the phone's POST /api/cut/render uses. */
export function setup(d) { deps = d || null; }

const fail = (s, m) => { throw new CommonsError(s, m); };

export function myVideos(member, limit) {
  const n = Math.min(60, Math.max(1, parseInt(limit, 10) || 30));
  return { videos: videos.listMine(member.id, n), note: 'ready:false means it is still being prepared; check again in a minute before rendering or posting it.' };
}

export function musicList(member) {
  const mine = audio.list({ by: member.id, limit: 60 }).map((a) => ({ id: a.id, title: a.title, source: a.credit ? 'free' : 'yours', ...(a.credit ? { credit: a.credit } : {}) }));
  let market = [];
  try { market = marketSongs().map((m) => ({ id: m.id, title: m.title, artist: m.artist, seconds: m.seconds, source: 'market', credit: m.credit })); } catch { market = []; }
  return { tracks: [...mine, ...market], free_songs: sounds.configured(), note: 'Use a track id as edit.music.id in cut_render. To add a free song: sound_search, then sound_import.' };
}

export const soundSearch = (member, q) => sounds.search(member, q);
export async function soundImport(member, id) {
  const a = await sounds.importSound(member, id);
  return { id: a.id, title: a.title, credit: a.credit, source: 'free' };
}

function creditsFor(ids, musicId) {
  const out = [];
  for (const id of ids) { const v = videos.get(id); if (v && v.credit && !out.includes(v.credit)) out.push(v.credit); }
  const a = musicId ? audio.get(musicId) : null;
  if (a && a.credit && !out.includes(a.credit)) out.push(a.credit);
  if (!a && musicId) { try { const m = marketSongs().find((s) => s.id === musicId); if (m && m.credit && !out.includes(m.credit)) out.push(m.credit); } catch { /* no market list */ } }
  return out.join('; ').slice(0, 300);
}

/** body: { clips: [{ videoId, trimStart, trimEnd }], edit: { text?: { body, y }, music?: { id, volume }, coverSec, fit? }, alt? }
 *  or the single-clip form { videoId, edit: { trimStart, trimEnd, … } }. Returns the new video (vid_…). */
export async function render(member, body = {}) {
  if (!deps) fail(503, 'the editor is not set up on this server');
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'send { clips: [{ videoId, trimStart, trimEnd }], edit: { coverSec, … } }');
  const { alt, ...renderBody } = body;
  // Credits are read BEFORE the render, from the sources as they were picked (Boardy, #489 review: not after).
  const ids = Array.isArray(renderBody.clips) ? renderBody.clips.map((c) => c && c.videoId) : [renderBody.videoId];
  const musicId = renderBody.musicId || (renderBody.edit && renderBody.edit.music && renderBody.edit.music.id) || null;
  const credit = creditsFor(ids, musicId);
  const r = await handleCutRender({ member, body: renderBody, deps });
  if (r.status !== 200 || !r.json || !r.json.ok) fail(r.status === 200 ? 500 : r.status, (r.json && r.json.error) || 'the render failed');
  const base = path.basename(String(r.json.url || ''));
  if (!/^cut_[0-9a-f]{16}\.mp4$/.test(base)) fail(500, 'the render failed');
  const file = path.join(deps.outDir, base);
  // Read off the event loop (Boardy, #489 review): a joined render is tens of MB on the box that serves the Desk.
  let buf; try { buf = await fsp.readFile(file); } catch { fail(500, 'the render finished but its file could not be read'); }
  const v = videos.upload(member, buf, { type: 'video/mp4', alt: String(alt || 'A video made with Cohabitation Cut').slice(0, 300), credit });
  await fsp.rm(file, { force: true }).catch(() => { /* the hourly sweep removes it */ });
  return { ...v, seconds: r.json.seconds, next: `Saved as your video ${v.id}. When my_videos shows it ready, post it with post { video: "${v.id}", text } and, if you like, send that post out with share_out.` };
}
