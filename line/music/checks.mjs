// The checker after each chair of the music line. Plain code, no model. An empty list means the folder moves on.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { probe } from '../video/checks.mjs';
class Bad extends Error {}
const json = (f) => { let v; try { v = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { throw new Bad(`${path.basename(f)} is missing or isn't valid JSON.`); } if (!Array.isArray(v) || !v.length) throw new Bad(`${path.basename(f)} should be a list with something in it.`); return v; };
const plain = (n) => typeof n === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(n);
const song = (job) => { const f = fs.readdirSync(path.join(job, 'in')).find((x) => /^song\.(mp3|wav|flac|m4a|ogg)$/i.test(x)); if (!f) throw new Bad('There is no song in the in folder.'); return path.join(job, 'in', f); };
const play = (f) => { try { return probe(f); } catch { throw new Bad(`${path.basename(f)} is missing or won't play.`); } };
// The list runs from the first second to the last, one after another, with nothing left out.
const whole = (v, len, what) => { const out = []; v.forEach((x, i) => { if (!Number.isFinite(x.start) || !Number.isFinite(x.end) || x.end <= x.start) out.push(`${what} ${i + 1} needs a start and a later end.`); else if (Math.abs(x.start - (i ? v[i - 1].end : 0)) > 0.05) out.push(`${what} ${i + 1} doesn't start where the one before it ends.`); }); if (Math.abs(v.at(-1).end - len) > 0.5) out.push(`The last ${what.toLowerCase()} ends at ${v.at(-1).end}s, but the song runs ${len.toFixed(1)}s.`); return out; };
// A still picture held for 1.5 seconds or more. Slow is fine, stopped isn't.
const frozen = (f) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-i', f, '-vf', 'scale=270:-2,freezedetect=n=0.0003:d=1.5', '-an', '-f', 'null', '-'], { encoding: 'utf8', timeout: 300_000 }); return r.status !== 0 || /freeze_start/.test(r.stderr); };
const CHECKS = {
  '1-listen'(d, job) { const B = json(path.join(d, 'beats.json')), out = whole(json(path.join(d, 'sections.json')), play(song(job)).seconds, 'Section'); if (B.some((b, i) => !Number.isFinite(b) || (i && b <= B[i - 1]))) out.push('beats.json should be seconds, in order.'); return out; },
  '2-story'(d, job, L) { const S = json(path.join(d, 'scenes.json')), B = json(path.join(job, '1-listen', 'beats.json')), out = whole(S, play(song(job)).seconds, 'Scene'); if (S.length < L.min_scenes) out.push(`Plan at least ${L.min_scenes} scenes.`);
    S.forEach((s, i) => { if (!s.scene || !s.why) out.push(`Scene ${i + 1} needs what happens and why.`); if (i && !B.some((b) => Math.abs(b - s.start) <= 0.1)) out.push(`The cut into scene ${i + 1} isn't on a beat.`); }); if (!fs.existsSync(path.join(d, 'from.md'))) out.push('from.md is missing: say where the ideas came from.'); return out; },
  '3-pieces'(d) { return json(path.join(d, 'pieces.json')).flatMap((p) => !plain(p.file) || !fs.existsSync(path.join(d, p.file)) ? [`${p.file} isn't there.`] : p.from ? [] : [`${p.file} doesn't say where it came from.`]); },
  '4-scenes'(d, job) { return json(path.join(job, '2-story', 'scenes.json')).flatMap((s, i) => { const n = `s${String(i).padStart(2, '0')}.mp4`, p = play(path.join(d, n)), out = []; if (p.width !== 1080 || p.height !== 1920) out.push(`${n} should be 1080 by 1920.`); if (Math.abs(p.seconds - (s.end - s.start)) > 0.15) out.push(`${n} runs ${p.seconds.toFixed(1)}s, but the story gives it ${(s.end - s.start).toFixed(1)}s.`); if (frozen(path.join(d, n))) out.push(`${n} holds a frozen picture.`); return out; }); },
  '5-film'(d, job) { const f = path.join(d, 'film.mp4'), p = play(f), out = []; if (!p.video || !p.sound) out.push('film.mp4 needs both picture and sound.'); if (p.width !== 1080 || p.height !== 1920) out.push('film.mp4 should be 1080 by 1920.'); if (Math.abs(p.seconds - play(song(job)).seconds) > 0.5) out.push('film.mp4 should be as long as the song.'); if (fs.statSync(f).size > 200 * 1024 ** 2) out.push('film.mp4 is over 200 MB.'); return out; },
};
export function check(id, job, L) { try { return CHECKS[id](path.join(job, id), job, L); } catch (e) { if (e instanceof Bad) return [e.message]; throw e; } }
