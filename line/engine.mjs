// The work line (Geoffrey, Dec 26, 2026): chairs in a circle, one project in the middle. Each chair gets its own instructions and
// only the folders it needs, does one job, and a checker decides whether the project moves on. A chair that fails gets the
// problems back in plain words and tries again; after line.tries it stops and waits for a person. It never skips a chair.
//
// worker({ chair, instructions, reads, folder, problems, attempt }) does the work and returns { cost } in dollars.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
export const fingerprint = (dir) => fs.existsSync(dir) ? sha256(fs.readdirSync(dir, { recursive: true }).map(String).sort().filter((f) => fs.statSync(path.join(dir, f)).isFile()).map((f) => `${f}:${sha(path.join(dir, f))}`).join('\n')) : null;
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

export async function runLine({ line, lineDir, job, worker, check, cap = 1, onEvent = () => {} }) {
  const log = path.join(job, 'log.jsonl'), stateFile = path.join(job, 'state.json'); let state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : { done: {}, spent: 0 };
  const save = () => { fs.writeFileSync(stateFile + '.tmp', JSON.stringify(state, null, 2)); fs.renameSync(stateFile + '.tmp', stateFile); };
  const say = (type, x = {}) => { const e = { ts: new Date().toISOString(), type, ...x }; fs.appendFileSync(log, JSON.stringify(e) + '\n'); onEvent(e); return e; };
  for (const c of line.chairs) {
    const folder = path.join(job, c.id), inputs = sha256(c.reads.map((r) => `${r}=${fingerprint(path.join(job, r))}`).join('\n'));
    // Finished work is kept only while what it was made from, and the work itself, are unchanged.
    const d = state.done[c.id]; if (d && d.inputs === inputs && d.output === fingerprint(folder)) { say('kept', { chair: c.id }); continue; }
    delete state.done[c.id]; let problems = [], ok = false;
    for (let attempt = 1; attempt <= line.tries && !ok; attempt++) {
      if (state.spent >= cap) { say('stopped', { chair: c.id, why: 'spending limit' }); save(); return { finished: false, at: c.id, why: `The spending limit of $${cap} is reached.`, spent: state.spent }; }
      fs.mkdirSync(folder, { recursive: true }); say('working', { chair: c.id, job: c.job, attempt });
      const before = c.reads.map((r) => fingerprint(path.join(job, r)));
      try { const r = await worker({ chair: c.id, instructions: fs.readFileSync(path.join(lineDir, 'chairs', `${c.id}.md`), 'utf8'), reads: c.reads.map((x) => path.join(job, x)), folder, problems, attempt, left: cap - state.spent }); state.spent += Number.isFinite(r?.cost) && r.cost > 0 ? r.cost : 0; problems = []; }
      catch (e) { state.spent += Number.isFinite(e.cost) && e.cost > 0 ? e.cost : 0; problems = [`The work stopped with an error: ${e.message}`]; }
      save();
      if (c.reads.some((r, i) => fingerprint(path.join(job, r)) !== before[i])) { say('stopped', { chair: c.id, why: 'changed another chair\'s folder' }); return { finished: false, at: c.id, why: `${c.job} changed work that isn't theirs.`, spent: state.spent }; }
      if (!problems.length) problems = check(c.id, job, line);
      ok = !problems.length; say(ok ? 'passed' : 'sent_back', { chair: c.id, attempt, ...(ok ? {} : { problems }) });
    }
    if (!ok) { save(); say('stopped', { chair: c.id, why: 'needs a person' }); return { finished: false, at: c.id, why: `${c.job} tried ${line.tries} times and still has problems.`, problems, spent: state.spent }; }
    state.done[c.id] = { inputs, output: fingerprint(folder) }; save();
  }
  say('finished', { spent: state.spent }); return { finished: true, spent: state.spent };
}
