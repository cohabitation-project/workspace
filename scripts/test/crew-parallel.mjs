// Parallel crew (Geoffrey, 2026-12-18: "the orchestration cannot test one agent at a time"). A team marked parallel
// in teams/teams.json launches EVERY member at its slot (one workflow run each) instead of one member in rotation,
// and stops launching once today's logged session cost reaches the team's daily_usd_cap. This runs the real runner
// on a copy of the tree, so no state or log lands in the repository. No model is called.
// Run: node scripts/test/crew-parallel.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
let failures = 0; const ok = (n, c, extra = '') => { console.log(`${c ? '✓' : '✗'} ${n}${!c && extra ? ' — ' + extra : ''}`); if (!c) failures++; };

const W = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-parallel-'));
for (const d of ['scripts', 'config', 'delegations']) if (fs.existsSync(path.join(ROOT, d))) fs.cpSync(path.join(ROOT, d), path.join(W, d), { recursive: true });
fs.mkdirSync(path.join(W, 'teams', 'crew', 'sessions'), { recursive: true });
for (const f of ['package.json', 'teams/teams.json', 'teams/schedule.json']) fs.copyFileSync(path.join(ROOT, f), path.join(W, f));
fs.writeFileSync(path.join(W, 'teams', 'sessions-state.json'), '{}\n');
if (fs.existsSync(path.join(ROOT, 'node_modules'))) fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(W, 'node_modules'));
const runner = path.join(W, 'scripts', 'team-agent.mjs');
const m = await import(runner);

// The real crew config: parallel, five members, a $10 day.
const teams = JSON.parse(fs.readFileSync(path.join(ROOT, 'teams', 'teams.json'), 'utf8'));
const sched = JSON.parse(fs.readFileSync(path.join(ROOT, 'teams', 'schedule.json'), 'utf8'));
ok('crew is parallel, with more than one member', teams.crew.parallel === true && teams.crew.members.length > 1, JSON.stringify(teams.crew.members));
ok('crew has a daily dollar cap', Number(sched.teams.crew.daily_usd_cap) > 0);

// A crew slot (17:00 UTC) on a fixed day.
const at = new Date('2030-01-02T17:05:00Z');
ok('a parallel team is not in the one-member rotation', !m.dueTeams(at, {}).includes('crew'));
ok('a parallel team is due for fan-out at its slot', m.dueTeams(at, {}, { parallel: true }).includes('crew'));

const fan = (env = {}) => execFileSync(process.execPath, [runner, '--fan-out'], { cwd: W, env: { ...process.env, ...env, NOW_FOR_TEST: '' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
// fanOut uses the real clock; give the state file a slot that has not run yet by checking the pure functions instead.
const roster = JSON.parse(fs.readFileSync(path.join(W, 'config', 'agents.json'), 'utf8'));
const names = new Set((Array.isArray(roster) ? roster : roster.agents || Object.values(roster)).map((a) => a.name));
ok('every crew member is on the roster', teams.crew.members.every((k) => names.has(k)), teams.crew.members.filter((k) => !names.has(k)).join(', '));

// The cap: nothing logged → under; logged sessions add up; at the cap → over.
const day = at.toISOString().slice(0, 10);
const logf = (k, usd) => fs.writeFileSync(path.join(W, 'teams', 'crew', 'sessions', `${day}-${k}-t_x.jsonl`), [JSON.stringify({ event: 'start' }), JSON.stringify({ event: 'end', cost_usd: usd })].join('\n') + '\n');
ok('nothing logged today: $0 and under the cap', m.spentToday('crew', at) === 0 && !m.overCap('crew', at));
logf('deepseek', 0.42); logf('gemini', 0.08); fs.writeFileSync(path.join(W, 'teams', 'crew', 'sessions', `${day}-kimi-t_y.jsonl`), '{"event":"end","cost_usd":1.5}\n{"event":"end"'); // a torn last line is skipped
ok('logged session costs add up, a torn line is skipped', m.spentToday('crew', at) === 2, String(m.spentToday('crew', at)));
fs.writeFileSync(path.join(W, 'teams', 'crew', 'sessions', `2030-01-01-claude-t_z.jsonl`), '{"event":"end","cost_usd":50}\n');
ok("yesterday's spend doesn't count today", m.spentToday('crew', at) === 2);
fs.writeFileSync(path.join(W, 'teams', 'crew', 'sessions', `${day}-gpt-t_n.jsonl`), '{"event":"end","cost_usd":null}\n');
ok('a session with no reported cost still counts (estimate)', m.spentToday('crew', at) === 2.5, String(m.spentToday('crew', at)));
logf('gpt', 8);
ok('at the cap: over, so no new seats', m.overCap('crew', at), String(m.spentToday('crew', at)));

// The workflow dispatches only clean "team kin" lines, never a log line.
const wf = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'team-work.yml'), 'utf8');
ok('the workflow fans out with --fan-out and dispatches one run per seat', /team-agent\.mjs --fan-out \| grep -E '\^\[a-z\]\[a-z0-9-\]\* \[A-Za-z0-9-\]\+\$' \|\| true/.test(wf) && /gh workflow run team-work\.yml --ref main -f team="\$team" -f kin="\$kin"/.test(wf));
ok('each seat has its own concurrency group (team and kin)', /group: team-work-\$\{\{ inputs\.team \|\| 'all' \}\}-\$\{\{ inputs\.kin \|\| 'scheduled' \}\}/.test(wf));
ok('the cap message goes to stderr, so it is never dispatched', /console\.error\(`\[team-agent\] \$\{team\}: today's cap/.test(fs.readFileSync(path.join(ROOT, 'scripts', 'team-agent.mjs'), 'utf8')));
// The launch step must stay green when nobody launches (Ash, #528): run its exact shell under bash -eo pipefail
// with a runner that prints nothing, then with two seats and a dispatch that fails for one.
const step = wf.match(/- name: Launch parallel teams[\s\S]*?run: \|\n([\s\S]*?)\n\n/);
ok('found the launch step', !!step);
if (step) {
  const body = step[1].split('\n').map((l) => l.replace(/^ {10}/, '')).join('\n');
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-bin-'));
  const runStep = (fanout, ghFailFor = '') => {
    fs.writeFileSync(path.join(bin, 'node'), `#!/bin/sh\nprintf '%s' "${fanout}"\necho '[team-agent] crew: cap message on stderr' >&2\n`, { mode: 0o755 });
    fs.writeFileSync(path.join(bin, 'gh'), `#!/bin/sh\ncase "$*" in *"kin=${ghFailFor || '__none__'}"*) exit 1;; esac\necho "dispatched $*"\n`, { mode: 0o755 });
    try { return { code: 0, out: execFileSync('bash', ['-eo', 'pipefail', '-c', body], { env: { ...process.env, PATH: `${bin}:${process.env.PATH}` }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }; }
    catch (e) { return { code: e.status, out: String(e.stdout || '') + String(e.stderr || '') }; }
  };
  const empty = runStep('');
  ok('no seats this hour: the step is green and says so', empty.code === 0 && /no parallel seats/.test(empty.out), JSON.stringify(empty));
  const two = runStep('crew DeepSeek\ncrew Gemini\n', 'Gemini');
  ok('two seats: both dispatched, a failed one is a named warning, the step stays green', two.code === 0 && /launched crew \/ DeepSeek/.test(two.out) && /::warning::could not launch crew \/ Gemini/.test(two.out), JSON.stringify(two));
  fs.rmSync(bin, { recursive: true, force: true });
}
// fan-out output is only seat lines (stderr carries the rest)
let out = ''; try { out = fan(); } catch (e) { out = String(e.stdout || ''); }
ok('--fan-out prints only "team kin" lines (or nothing)', out.split('\n').filter(Boolean).every((l) => /^[a-z][a-z0-9-]* [A-Za-z0-9-]+$/.test(l)), out.slice(0, 200));

fs.rmSync(W, { recursive: true, force: true });
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
