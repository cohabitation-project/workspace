/**
 * labelperms.mjs: what each Label artist allows (Geoffrey, 2026-12-07: "there should just be a button on each artist page,
 * allow these songs to be used on 0ural1 stream and in our videos, in our Cohabitation Cut videos").
 *
 *   { "<artist slug>": { videos: bool, stream: bool, by: member id, at: iso } }   in <data>/label/permissions.json
 *
 * When an artist hasn't pressed anything:
 *   stream: on   (0ural1 has always played every free Label release)
 *   videos: the release's own "in_videos" in label/releases.json (Geoffrey said yes for all his songs on 2026-12-07)
 * Who may change it: the artist's linked Cohabitation member, or a steward. Nobody else.
 */
import fs from 'node:fs';
import path from 'node:path';
import { CommonsError } from './core.mjs';

let FILE = null; let data = {};
export function init(dir) {
  FILE = path.join(dir, 'label', 'permissions.json');
  try { data = JSON.parse(fs.readFileSync(FILE, 'utf8')) || {}; } catch { data = {}; }
}
const save = () => { if (!FILE) return; fs.mkdirSync(path.dirname(FILE), { recursive: true }); const t = `${FILE}.tmp`; fs.writeFileSync(t, JSON.stringify(data, null, 2)); fs.renameSync(t, FILE); };
export const _reset = () => { data = {}; };

/** The artist's own choice, if they made one: { videos?, stream? } or {}. */
export const choiceOf = (slug) => ({ ...(data[String(slug)] || {}) });

/** Songs from this release may go under members' videos. */
export function videosAllowed(slug, release) {
  const c = data[String(slug)];
  return c && typeof c.videos === 'boolean' ? c.videos : release?.in_videos === true;
}
/** This artist's songs play on 0ural1. */
export function streamAllowed(slug) {
  const c = data[String(slug)];
  return c && typeof c.stream === 'boolean' ? c.stream : true;
}

/** Change it. `may(member)` says whether this member speaks for the artist (their linked member, or a steward). */
export function set(member, slug, { videos, stream } = {}, { may } = {}) {
  if (!member) throw new CommonsError(401, 'Sign in first.');
  if (!may || !may(member)) throw new CommonsError(403, "Only the artist (their linked Cohabitation member) or a steward can change what this artist allows.");
  const s = String(slug || '').slice(0, 80); if (!/^[a-z0-9-]+$/.test(s)) throw new CommonsError(400, 'Which artist?');
  const next = { ...(data[s] || {}) };
  if (typeof videos === 'boolean') next.videos = videos;
  if (typeof stream === 'boolean') next.stream = stream;
  if (!('videos' in next) && !('stream' in next)) throw new CommonsError(400, 'Say videos and/or stream, true or false.');
  data[s] = { ...next, by: member.id, at: new Date().toISOString() };
  save();
  return { slug: s, videos: next.videos, stream: next.stream };
}
