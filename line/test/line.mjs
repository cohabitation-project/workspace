// A real 90-second video through all seven chairs, with scripted workers in place of paid agents. Every file is really made.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { runLine, briefing } from '../engine.mjs';
import { check, probe } from '../video/checks.mjs';
const lineDir = path.resolve(import.meta.dirname, '..', 'video'), { booth, ...line } = JSON.parse(fs.readFileSync(path.join(lineDir, 'line.json'), 'utf8')), ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { timeout: 120_000 }), put = (d, n, v) => fs.writeFileSync(path.join(d, n), typeof v === 'string' ? v : JSON.stringify(v));
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'line-')); fs.mkdirSync(path.join(base, 'in')); ff('-f', 'lavfi', '-i', 'testsrc=s=320x180:r=10:d=90', '-f', 'lavfi', '-i', 'sine=d=90', '-shortest', '-pix_fmt', 'yuv420p', '-preset', 'ultrafast', path.join(base, 'in', 'video.mp4')); put(path.join(base, 'in'), 'brief.md', 'Test video.');
const T = Array.from({ length: 18 }, (_, i) => ({ start: i * 5, end: i * 5 + 5, text: `this is spoken line number ${i}` })), M = [0, 30, 60].map((s) => ({ start: s, end: s + 15, why: 'clear point' })), V = path.join(base, 'in', 'video.mp4'), ts = (s) => `00:00:${String(s).padStart(2, '0')},000`;
const good = {
  '1-words': (d) => { put(d, 'transcript.json', T); put(d, 'moments.json', M); },
  '2-long': (d) => { ff('-i', V, '-t', '40', '-preset', 'ultrafast', path.join(d, 'long.mp4')); put(d, 'cuts.json', [{ start: 0, end: 40 }]); },
  '3-clips': (d) => { M.forEach((m, i) => ff('-ss', String(m.start), '-i', V, '-t', '15', '-vf', 'scale=1080:-2,pad=1080:1920:0:(oh-ih)/2', '-preset', 'ultrafast', path.join(d, `clip-${i + 1}.mp4`))); put(d, 'clips.json', M.map((m, i) => ({ file: `clip-${i + 1}.mp4`, start: m.start, end: m.end }))); },
  '4-captions': (d) => M.forEach((m, i) => put(d, `clip-${i + 1}.srt`, T.filter((t) => t.start >= m.start && t.end <= m.end).map((t, k) => `${k + 1}\n${ts(t.start - m.start)} --> ${ts(t.end - m.start)}\n${t.text}`).join('\n\n'))),
  '5-sound': (d, j) => { [1, 2, 3].forEach((i) => fs.copyFileSync(path.join(j, '3-clips', `clip-${i}.mp4`), path.join(d, `clip-${i}.mp4`))); put(d, 'music.json', [1, 2, 3].map((i) => ({ file: `clip-${i}.mp4`, song: null }))); },
  '6-posts': (d) => put(d, 'posts.json', [1, 2, 3].map((i) => ({ file: `clip-${i}.mp4`, site: 'tiktok', text: `Line number ${i}` }))),
  '7-schedule': (d) => put(d, 'schedule.json', { approved_by: null, posts: [0, 1, 2].map((i) => ({ post: i, at: `2027-01-0${i + 4}T17:00:00Z` })) }),
};
const worker = (over = {}, seen = []) => async (w) => { seen.push(w); (over[w.chair] || good[w.chair])(w.folder, path.dirname(w.folder), w); return { cost: 0.001 }; };
const go = (job, w, x = {}) => runLine({ line, lineDir, job, worker: w, check, ...x }), copy = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'line-')); fs.cpSync(base, d, { recursive: true }); return d; };

test('a whole job goes round, is checked at every chair, and ends unapproved', async () => {
  const seen = [], r = await go(base, worker({}, seen)); assert.deepEqual(r.finished, true, JSON.stringify(r)); assert.deepEqual(seen.map((s) => s.chair), line.chairs.map((c) => c.id)); assert.ok(seen.every((s) => s.instructions.startsWith('# Chair'))); assert.ok(Math.abs(r.spent - 0.007) < 1e-9); assert.equal(probe(path.join(base, '5-sound', 'clip-1.mp4')).height, 1920); assert.equal(JSON.parse(fs.readFileSync(path.join(base, '7-schedule', 'schedule.json'))).approved_by, null);
});
test('running it again redoes nothing; changing one chair\'s work redoes it and whatever was made from it', async () => {
  const j = copy(); let seen = []; await go(j, worker({}, seen)); assert.equal(seen.length, 0); put(path.join(j, '6-posts'), 'posts.json', []); await go(j, worker({}, seen)); assert.deepEqual(seen.map((s) => s.chair), ['6-posts']);
  put(path.join(j, 'in'), 'brief.md', 'New brief.'); seen = []; await go(j, worker({}, seen)); assert.ok(seen.some((s) => s.chair === '1-words'));
});
test('bad work goes back with the reason, and gets fixed', async () => {
  const j = copy(), seen = []; fs.rmSync(path.join(j, '6-posts'), { recursive: true }); const r = await go(j, worker({ '6-posts': (d, _, w) => w.attempt === 1 ? put(d, 'posts.json', [1, 2, 3].map((i) => ({ file: `clip-${i}.mp4`, site: 'x', text: 'z'.repeat(300) }))) : good['6-posts'](d) }, seen)); assert.equal(r.finished, true); assert.match(seen[1].problems[0], /300 characters. x allows 280/);
});
test('a chair that keeps failing stops the line for a person; so does the spending limit, and touching someone else\'s folder', async () => {
  let j = copy(); fs.rmSync(path.join(j, '4-captions'), { recursive: true }); let r = await go(j, worker({ '4-captions': () => {} })); assert.equal(r.finished, false); assert.equal(r.at, '4-captions'); assert.match(r.problems[0], /missing/);
  j = copy(); fs.rmSync(path.join(j, 'state.json')); r = await go(j, worker(), { cap: 0.002 }); assert.match(r.why, /spending limit/);
  j = copy(); fs.rmSync(path.join(j, '6-posts'), { recursive: true }); r = await go(j, worker({ '6-posts': (d, job) => { good['6-posts'](d); put(path.join(job, 'in'), 'brief.md', 'mine now'); } })); assert.match(r.why, /isn't theirs/);
});
test('the booth: waits for a call, passes directions on, sends work back with the reviewer\'s note, and only a second agent can pass it', async () => {
  const j = copy(), B = path.join(j, 'booth'), L = { ...line, booth }, seen = [], run = () => go(j, worker({}, seen), { line: L }); fs.rmSync(path.join(j, 'state.json')); fs.mkdirSync(B);
  assert.equal((await run()).waiting, 'caller'); assert.equal(seen.length, 0); put(B, 'call.json', { caller: 'Ash', directions: { '6-posts': 'Warm and short.' } });
  assert.equal((await run()).waiting, 'reviewer'); assert.equal(seen.find((s) => s.chair === '6-posts').direction, 'Warm and short.'); let { work } = JSON.parse(fs.readFileSync(path.join(B, 'to-review.json')));
  put(B, 'review.json', { reviewer: 'Ash', work, verdict: 'pass' }); assert.equal((await run()).waiting, 'reviewer', 'the caller cannot review'); put(B, 'review.json', { reviewer: 'Boardy', work: 'old', verdict: 'pass' }); assert.equal((await run()).waiting, 'reviewer', 'an old review does not count');
  for (let i = 0; i < booth.rounds; i++) { seen.length = 0; put(B, 'review.json', { reviewer: 'Boardy', work, verdict: 'redo', notes: { '6-posts': 'Say what the clip shows.' } }); assert.equal((await go(j, worker({ '6-posts': (d) => put(d, 'posts.json', [1, 2, 3].map((n) => ({ file: `clip-${n}.mp4`, site: 'tiktok', text: `Take ${i} of ${n}` }))) }, seen), { line: L })).waiting, 'reviewer'); assert.equal(seen[0].chair, '6-posts'); assert.match(seen[0].problems[0], /From the reviewer: Say what/); work = JSON.parse(fs.readFileSync(path.join(B, 'to-review.json'))).work; }
  put(B, 'review.json', { reviewer: 'Boardy', work, verdict: 'redo', notes: { '6-posts': 'Again.' } }); assert.equal((await run()).waiting, 'person'); put(B, 'review.json', { reviewer: 'Boardy', work, verdict: 'pass' }); assert.equal((await run()).finished, true);
});
test('each chair is told its own job and at most three shared rules, well under the limit, and every file it names is there', () => {
  for (const c of line.chairs) { const b = briefing(lineDir, c, line.max_tokens_to_read); assert.ok(b.refs.length <= 3 && b.tokens < 1500, `${c.id} ${b.tokens}`); for (const h of ['## Inputs', '## Process', '## Check']) assert.ok(b.instructions.includes(h), `${c.id} ${h}`); const named = [...b.instructions.matchAll(/`\.\.\/\.\.\/_shared\/([\w-]+)\.md`/g)].map((m) => m[1]); assert.deepEqual(named, c.refs || []); for (const [, t] of b.instructions.matchAll(/_tools\/([\w.]+)/g)) assert.ok(fs.existsSync(path.join(lineDir, '_tools', t)), t); }
  assert.throws(() => briefing(lineDir, line.chairs[0], 10), /Split the job/); assert.equal(fs.readFileSync(path.join(base, '3-clips', 'check.md'), 'utf8'), 'pass\n');
});
test('tidy.py takes out the long pauses for real, and the um that stands alone', () => {
  const j = fs.mkdtempSync(path.join(os.tmpdir(), 'tidy-')); ff('-f', 'lavfi', '-i', 'testsrc=s=160x90:r=25:d=12', '-f', 'lavfi', '-i', "aevalsrc='0.3*sin(880*PI*t)*(lt(t,3)+between(t,5,5.4)+between(t,6,9))':d=12", '-shortest', '-pix_fmt', 'yuv420p', '-preset', 'ultrafast', path.join(j, 'video.mp4'));
  put(j, 'words.json', [{ w: 'Hello.', start: 0.2, end: 2.9 }, { w: 'Um,', start: 5, end: 5.3 }, { w: 'goodbye.', start: 6.1, end: 8.9 }]); put(j, 'transcript.json', [{ start: 0.2, end: 2.9, text: 'Hello.' }, { start: 5, end: 8.9, text: 'Um, goodbye.' }]);
  execFileSync('python3', ['-I', path.join(lineDir, '_tools', 'tidy.py'), path.join(j, 'video.mp4'), j, path.join(j, 'out')]); const keep = JSON.parse(fs.readFileSync(path.join(j, 'out', 'cuts.json'))), secs = probe(path.join(j, 'out', 'long.mp4')).seconds; assert.ok(secs > 6 && secs < 7.2, String(secs)); assert.ok(!keep.some((k) => k.start < 5.2 && k.end > 5.2), JSON.stringify(keep));
});
test('the checker catches what would embarrass us', () => {
  const j = copy(), bad = (chair, name, v, re) => { const f = path.join(j, chair, name), was = fs.readFileSync(f); put(path.join(j, chair), name, v); assert.match(check(chair, j, line).join(' '), re); fs.writeFileSync(f, was); assert.deepEqual(check(chair, j, line), []); };
  bad('1-words', 'transcript.json', T.slice(0, 3), /stops at 15s/); bad('1-words', 'moments.json', [...M.slice(0, 2), { start: 60, end: 63, why: 'x' }], /is 3s/); bad('2-long', 'cuts.json', [{ start: 0, end: 80 }], /cuts add up to 80/);
  bad('3-clips', 'clips.json', M.map((m, i) => ({ file: `clip-${i + 1}.mp4`, start: m.start + 10, end: m.end + 10 })), /chosen moments/); bad('3-clips', 'clips.json', M.map((m, i) => ({ file: `clip-${i + 1}.mp4`, start: m.start, end: m.end - 2 })), /ends in the middle of a sentence/); bad('3-clips', 'clips.json', [{ file: '../in/video.mp4', start: 0, end: 15 }], /plain file name/); bad('4-captions', 'clip-1.srt', '1\n00:00:00,000 --> 00:00:05,000\nbuy my amazing course today', /words nobody says/);
  bad('5-sound', 'music.json', [1, 2, 3].map((i) => ({ file: `clip-${i}.mp4`, song: { title: 'Hit song' } })), /licence/); bad('6-posts', 'posts.json', [{ file: 'clip-1.mp4', site: 'constructor', text: 'x' }], /isn't one of our sites/); bad('7-schedule', 'schedule.json', { approved_by: 'Setu', posts: [] }, /Only a person approves/);
});
