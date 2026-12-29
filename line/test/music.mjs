// The music line's checks, on a small real song and real scenes. A flat still must never pass as a video.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { runLine } from '../engine.mjs';
import { check } from '../music/checks.mjs';
const lineDir = path.resolve(import.meta.dirname, '..', 'music'), line = JSON.parse(fs.readFileSync(path.join(lineDir, 'line.json'), 'utf8')), ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]), put = (d, f, x) => fs.writeFileSync(path.join(d, f), typeof x === 'string' ? x : JSON.stringify(x));
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'music-')); fs.mkdirSync(path.join(base, 'in')); fs.mkdirSync(path.join(base, 'booth')); ff('-f', 'lavfi', '-i', 'sine=d=12', path.join(base, 'in', 'song.wav')); put(path.join(base, 'booth'), 'call.json', { caller: 'Ash', directions: { '2-story': 'Follow the song.' } });
const S = Array.from({ length: 6 }, (_, i) => ({ start: i * 2, end: i * 2 + 2, scene: `scene ${i}`, why: 'the bar' })), scene = (f, src) => ff('-f', 'lavfi', '-i', `${src}s=1080x1920:r=10:d=2`, '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', f);
scene(path.join(base, 'moves.mp4'), 'testsrc='); scene(path.join(base, 'still.mp4'), 'color=c=blue:');
const good = {
  '1-listen': (d) => { put(d, 'beats.json', Array.from({ length: 24 }, (_, i) => i / 2)); put(d, 'sections.json', [{ start: 0, end: 12, what: 'all of it' }]); },
  '2-story': (d) => { put(d, 'scenes.json', S); put(d, 'from.md', 'the artist said so'); },
  '3-pieces': (d) => { put(d, 'figure.png', 'x'); put(d, 'pieces.json', [{ file: 'figure.png', from: 'cover.png' }]); },
  '4-scenes': (d) => S.forEach((_, i) => fs.copyFileSync(path.join(base, 'moves.mp4'), path.join(d, `s0${i}.mp4`))),
  '5-film': (d) => { put(d, 'l.txt', S.map(() => `file '${path.join(base, 'moves.mp4')}'`).join('\n')); ff('-f', 'concat', '-safe', '0', '-i', path.join(d, 'l.txt'), '-i', path.join(base, 'in', 'song.wav'), '-c:v', 'copy', path.join(d, 'film.mp4')); fs.rmSync(path.join(d, 'l.txt')); },
};
const go = (job, over = {}) => runLine({ line, lineDir, job, check, worker: async (w) => { (over[w.chair] || good[w.chair])(w.folder); return { cost: 0 }; } }), copy = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'music-')); fs.cpSync(base, d, { recursive: true }); return d; };

test('a song goes round five chairs and then waits for a reviewer', async () => { const r = await go(copy()); assert.equal(r.waiting, 'reviewer', JSON.stringify(r)); });
test('a flat still is sent back', async () => { const r = await go(copy(), { '4-scenes': (d) => S.forEach((_, i) => fs.copyFileSync(path.join(base, i === 2 ? 'still.mp4' : 'moves.mp4'), path.join(d, `s0${i}.mp4`))) }); assert.equal(r.at, '4-scenes'); assert.deepEqual(r.problems, ['s02.mp4 holds a frozen picture.']); });
test('a cut that misses the beat is sent back, and so is a piece with no source', async () => {
  const off = structuredClone(S); off[0].end = off[1].start = 2.25; let r = await go(copy(), { '2-story': (d) => { put(d, 'scenes.json', off); put(d, 'from.md', 'x'); } }); assert.deepEqual([r.at, r.problems], ['2-story', ["The cut into scene 2 isn't on a beat."]]);
  r = await go(copy(), { '3-pieces': (d) => { put(d, 'figure.png', 'x'); put(d, 'pieces.json', [{ file: 'figure.png' }]); } }); assert.equal(r.at, '3-pieces');
});

test('every genre study has a source for each song, never guesses a job, and says how thin it is', async () => {
  const { genres } = await import('../music/new-artist.mjs'), g = (x, f) => fs.readFileSync(path.join(lineDir, 'genres', x, f), 'utf8'); assert.ok(genres().length >= 10);
  for (const x of genres()) { const C = JSON.parse(g(x, 'cases.json')); assert.ok(C.length, x);
    for (const c of C) { assert.ok(c.source?.length && c.source.every((s) => /^https:\/\//.test(s)), `${x}: ${c.song} needs a source`); assert.ok(['borrowed line', 'mood', 'energy'].includes(c.job), `${x}: ${c.song}`); assert.ok(c.section && c.what_people_did, `${x}: ${c.song}`); }
    const f = g(x, 'formula.md'); assert.match(f, new RegExp(`Strength: ${C.length} of 10 songs`)); if (C.length < 3) assert.match(f, /Too few to call a formula/); }
});
test('a new artist folder starts with their genre inside, and an unknown genre is refused', async () => {
  const { newArtist } = await import('../music/new-artist.mjs'), into = fs.mkdtempSync(path.join(os.tmpdir(), 'artist-')), d = newArtist('José & The $& Band', 'country', into);
  assert.equal(path.basename(d), 'jose-the-band'); assert.match(fs.readFileSync(path.join(d, '1-artist.md'), 'utf8'), /^# José & The \$& Band\n/); assert.match(fs.readFileSync(path.join(d, '2-genre.md'), 'utf8'), /country/);
  assert.equal((fs.readFileSync(path.join(d, 'video-styles.md'), 'utf8').match(/^\d+\. /gm) || []).length, 100);
  assert.throws(() => newArtist('José & The $& Band', 'country', into), /already there/); assert.throws(() => newArtist('X', 'polka', into), /No study/); assert.throws(() => newArtist('../..', 'country', into), /name/);
});
