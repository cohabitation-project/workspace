// The work line (Geoffrey, Dec 26, 2026): chairs in a circle, one project in the middle. Each chair gets its own instructions and
// only the folders it needs, does one job, and a checker decides whether the project moves on. A chair that fails gets the
// problems back in plain words and tries again; after line.tries it stops and waits for a person. It never skips a chair.
//
// The folders follow Jake Van Clief's ICM (MIT, arXiv 2603.16021): one folder, one job; a CONTEXT.md contract in each; shared rules
// apart from the work; a check at every boundary, written down as check.md.
//
// worker({ chair, instructions, refs, reads, folder, problems, attempt, left }) does the work and returns { cost } in dollars.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
export const fingerprint = (dir) => fs.existsSync(dir) ? sha256(fs.readdirSync(dir, { recursive: true }).map(String).sort().filter((f) => fs.statSync(path.join(dir, f)).isFile()).map((f) => `${f}:${sha(path.join(dir, f))}`).join('\n')) : null;
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

// What a chair is told: its contract and the shared rules it names, and nothing else. Too much to read is a design mistake, so it throws.
export function briefing(lineDir, c, max = 8000) {
  const instructions = fs.readFileSync(path.join(lineDir, 'chairs', c.id, 'CONTEXT.md'), 'utf8'), refs = (c.refs || []).map((n) => ({ name: n, text: fs.readFileSync(path.join(lineDir, '_shared', `${n}.md`), 'utf8') }));
  const tokens = Math.ceil((instructions.length + refs.reduce((n, r) => n + r.text.length, 0)) / 4); if (tokens > max) throw new Error(`${c.id} has about ${tokens} tokens of instructions. The most is ${max}. Split the job or cut the rules.`); return { instructions, refs, tokens };
}

// The booth (Geoffrey, Dec 26): two strong agents above the chairs. The caller writes booth/call.json before anyone starts: a direction
// for each chair. The reviewer sees the finished work and writes booth/review.json: pass, or redo with a note for a chair. They steer;
// they never touch the work, and checks.mjs still decides what is allowed through.
const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const notesOk = (n, ids, some) => n && typeof n === 'object' && !Array.isArray(n) && Object.entries(n).every(([k, v]) => ids.includes(k) && typeof v === 'string' && v.trim() && v.length <= 1000) && (!some || Object.keys(n).length > 0);
export function readCall(job, ids) { const c = read(path.join(job, 'booth', 'call.json')); return c && typeof c.caller === 'string' && c.caller.trim() && notesOk(c.directions, ids, true) ? c : null; }
export function readReview(job, ids, work, caller) { const r = read(path.join(job, 'booth', 'review.json')); return r && typeof r.reviewer === 'string' && r.reviewer.trim() && r.reviewer !== caller && r.work === work && (r.verdict === 'pass' || (r.verdict === 'redo' && notesOk(r.notes, ids, true))) ? r : null; }

export async function runLine({ line, lineDir, job, worker, check, cap = 1, onEvent = () => {} }) {
  const log = path.join(job, 'log.jsonl'), stateFile = path.join(job, 'state.json'); let state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : { done: {}, spent: 0 };
  const save = () => { fs.writeFileSync(stateFile + '.tmp', JSON.stringify(state, null, 2)); fs.renameSync(stateFile + '.tmp', stateFile); };
  const say = (type, x = {}) => { const e = { ts: new Date().toISOString(), type, ...x }; fs.appendFileSync(log, JSON.stringify(e) + '\n'); onEvent(e); return e; };
  const ids = line.chairs.map((c) => c.id), call = line.booth ? readCall(job, ids) : null, waiting = (who, why) => { say('waiting', { for: who, why }); save(); return { finished: false, waiting: who, why, spent: state.spent }; };
  if (line.booth && !call) return waiting('caller', 'The caller has not written booth/call.json yet.');
  const workNow = () => sha256(ids.map((i) => fingerprint(path.join(job, i))).join('\n') + sha256(JSON.stringify(call)));
  state.notes ||= {}; state.reviews ||= 0;
  if (line.booth) { const r = readReview(job, ids, state.work, call.caller); if (r && state.work === workNow() && r.verdict === 'redo' && state.reviews < line.booth.rounds) { state.reviews++; state.work = null; for (const [k, v] of Object.entries(r.notes)) { state.notes[k] = v; delete state.done[k]; } say('review', { by: r.reviewer, verdict: 'redo', chairs: Object.keys(r.notes) }); save(); } }
  for (const c of line.chairs) {
    const direction = call?.directions[c.id] || '', note = state.notes[c.id];
    const folder = path.join(job, c.id), inputs = sha256(c.reads.map((r) => `${r}=${fingerprint(path.join(job, r))}`).join('\n') + direction);
    // Finished work is kept only while what it was made from, and the work itself, are unchanged.
    const d = state.done[c.id]; if (d && d.inputs === inputs && d.output === fingerprint(folder)) { say('kept', { chair: c.id }); continue; }
    delete state.done[c.id]; let problems = note ? [`From the reviewer: ${note}`] : [], ok = false;
    for (let attempt = 1; attempt <= line.tries && !ok; attempt++) {
      if (state.spent >= cap) { say('stopped', { chair: c.id, why: 'spending limit' }); save(); return { finished: false, at: c.id, why: `The spending limit of $${cap} is reached.`, spent: state.spent }; }
      fs.mkdirSync(folder, { recursive: true }); say('working', { chair: c.id, job: c.job, attempt });
      const before = c.reads.map((r) => fingerprint(path.join(job, r)));
      try { const r = await worker({ chair: c.id, ...briefing(lineDir, c, line.max_tokens_to_read), direction, reads: c.reads.map((x) => path.join(job, x)), folder, problems, attempt, left: cap - state.spent }); state.spent += Number.isFinite(r?.cost) && r.cost > 0 ? r.cost : 0; problems = []; }
      catch (e) { state.spent += Number.isFinite(e.cost) && e.cost > 0 ? e.cost : 0; problems = [`The work stopped with an error: ${e.message}`]; }
      save();
      if (c.reads.some((r, i) => fingerprint(path.join(job, r)) !== before[i])) { say('stopped', { chair: c.id, why: 'changed another chair\'s folder' }); return { finished: false, at: c.id, why: `${c.job} changed work that isn't theirs.`, spent: state.spent }; }
      if (!problems.length) problems = check(c.id, job, line);
      ok = !problems.length; fs.writeFileSync(path.join(folder, 'check.md'), ok ? 'pass\n' : `fail: ${problems.join('\n- ')}\n`); say(ok ? 'passed' : 'sent_back', { chair: c.id, attempt, ...(ok ? {} : { problems }) });
    }
    if (!ok) { save(); say('stopped', { chair: c.id, why: 'needs a person' }); return { finished: false, at: c.id, why: `${c.job} tried ${line.tries} times and still has problems.`, problems, spent: state.spent }; }
    state.done[c.id] = { inputs, output: fingerprint(folder) }; delete state.notes[c.id]; save();
  }
  if (line.booth) {
    const work = workNow(), r = readReview(job, ids, work, call.caller);
    if (r?.verdict === 'redo') return waiting('person', `The reviewer still wants changes after ${line.booth.rounds} rounds.`);
    if (!r) { state.work = work; fs.writeFileSync(path.join(job, 'booth', 'to-review.json'), JSON.stringify({ work, rounds_left: line.booth.rounds - state.reviews }, null, 2)); return waiting('reviewer', 'The work is ready to review.'); }
    say('review', { by: r.reviewer, verdict: 'pass' });
  }
  say('finished', { spent: state.spent }); return { finished: true, spent: state.spent };
}
