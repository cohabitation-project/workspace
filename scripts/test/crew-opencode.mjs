// The crew's worker runs on OpenCode (scripts/crew-opencode.mjs). This drives a real Desk session end to end against
// a real Commons server, with a stand-in for the opencode program (OPENCODE_BIN) so nothing is spent. It checks what
// the runner owes whatever the model does: the worker gets only its model key; only the card's files come back; the
// bench, not the model, gives the verdict; the Desk records the outcome; the cost is logged for the daily cap.
// Run: node scripts/test/crew-opencode.mjs
import net from 'node:net'; // a free port from the system: a random one once landed on a port fetch refuses (6000), and blocked a deploy
import fs from 'node:fs';
import { spawnSync } from 'node:child_process'; import os from 'node:os'; import path from 'node:path';
import { spawn } from 'node:child_process';
import { buildPrompt, opencodeConfig, opencodeModel, readEvents, collectChanges } from '../crew-opencode.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
let failures = 0; const ok = (n, c, extra = '') => { console.log(`${c ? '✓' : '✗'} ${n}${!c && extra ? ' — ' + extra : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- pure pieces
ok('model ids: OpenRouter and Anthropic seats', opencodeModel({ provider: 'openrouter', model: 'deepseek/x' }) === 'openrouter/deepseek/x' && opencodeModel({ provider: 'anthropic', model: 'claude-y' }) === 'anthropic/claude-y');
const cfg = opencodeConfig({ provider: 'openrouter', model: 'deepseek/x' });
ok('config denies web fetches and pushes, and names the seat\'s model', cfg.permission.webfetch === 'deny' && cfg.permission.bash['git push*'] === 'deny' && 'deepseek/x' in cfg.provider.openrouter.models);
const prompt = buildPrompt({ id: 't_1', title: 'T', deliverable: 'D', done_when: 'W', requires: 'R', context: 'C', allowed_files: ['a/b.mjs'], forbidden_files: ['commons/server.mjs'], test_cmd: ['commons/test/x.mjs'] }, '# Doc\n## Your session\n- use desk_submit\n## What is never yours to do\n- Push to main.\n## The score\nx');
ok('the prompt carries the whole card, the boundary, write-early, and the test command', /t_1/.test(prompt) && /ONLY these paths: a\/b\.mjs/.test(prompt) && /Write your change EARLY/.test(prompt) && /node --test commons\/test\/x\.mjs/.test(prompt) && /Never touch: commons\/server\.mjs/.test(prompt) && /Never yours to do\n- Push to main\./.test(prompt) && !/desk_submit/.test(prompt));
// the event shape seen from every seat in the Dec 18 smoke run
const ev = readEvents([
  '{"type":"step_finish","part":{"type":"step-finish","tokens":{"total":5810,"input":3956,"output":62},"cost":0.0004}}',
  'not json', '{"type":"text","part":{"type":"text","text":"DONE"}}',
  '{"type":"step_finish","part":{"type":"step-finish","tokens":{"total":5829},"cost":0.0006}}'].join('\n'));
ok('cost, tokens, steps and last words are read from the event stream', ev.cost_usd === 0.001 && ev.tokens === 11639 && ev.steps === 2 && ev.text === 'DONE', JSON.stringify(ev));
ok('no cost events: cost is unknown (null), not zero', readEvents('{"type":"text","part":{"type":"text","text":"hi"}}').cost_usd === null);

// ---- a copy of the runner, so nothing lands in the real tree
const W = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-oc-'));
for (const d of ['scripts', 'config', 'docs/crew', 'teams/crew', 'continuity', 'context']) if (fs.existsSync(path.join(ROOT, d))) fs.cpSync(path.join(ROOT, d), path.join(W, d), { recursive: true, filter: (s) => !/sessions|outputs/.test(path.basename(s)) });
for (const f of ['package.json', 'teams/teams.json', 'teams/schedule.json']) { fs.mkdirSync(path.dirname(path.join(W, f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), path.join(W, f)); }
fs.mkdirSync(path.join(W, 'teams', 'build'), { recursive: true });
fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(W, 'node_modules'));
fs.mkdirSync(path.join(W, 'commons', 'lib'), { recursive: true }); fs.mkdirSync(path.join(W, 'commons', 'test'), { recursive: true });
fs.writeFileSync(path.join(W, 'commons', 'lib', 'pilot.mjs'), 'export const x = 1;\n');
// the card's test: green only when the worker's change is in the tree the bench copies
fs.writeFileSync(path.join(W, 'commons', 'test', 'pilot-y.mjs'), "import test from 'node:test'; import assert from 'node:assert/strict';\nimport * as p from '../lib/pilot.mjs';\ntest('y', () => assert.equal(p.y, 2));\n");
fs.writeFileSync(path.join(W, 'CLAUDE.md'), 'stale brief\n');

// ---- the stand-in for opencode: does what FAKE_MODE says inside --dir, records its environment, prints events
const bin = path.join(W, 'fake-opencode.mjs');
fs.writeFileSync(bin, `#!/usr/bin/env node
import fs from 'node:fs'; import path from 'node:path';
const a = process.argv.slice(2); const dir = a[a.indexOf('--dir') + 1]; const mode = fs.readFileSync('${path.join(W, 'fake-mode')}', 'utf8').trim();
fs.writeFileSync('${path.join(W, 'fake-seen.json')}', JSON.stringify({ env: Object.keys(process.env), args: a.slice(0, -1), prompt: a.at(-1), claude: fs.existsSync(path.join(dir, 'CLAUDE.md')), git: fs.existsSync(path.join(dir, '.git')), cfg: JSON.parse(fs.readFileSync(path.join(dir, 'opencode.json'), 'utf8')) }));
if (mode === 'good' || mode === 'wrong') fs.writeFileSync(path.join(dir, 'commons/lib/pilot.mjs'), 'export const x = 1;\\nexport const y = ' + (mode === 'good' ? 2 : 3) + ';\\n');
if (mode === 'good') { fs.mkdirSync(path.join(dir, 'commons'), { recursive: true }); fs.writeFileSync(path.join(dir, 'commons/server.mjs'), 'outside the card\\n'); }
console.log(JSON.stringify({ type: 'step_finish', part: { type: 'step-finish', tokens: { total: 1200 }, cost: 0.0123 } }));
console.log(JSON.stringify({ type: 'text', part: { type: 'text', text: mode === 'nothing' ? 'I could not find the file.' : 'Added export y.' } }));
`, { mode: 0o755 });
fs.chmodSync(W, 0o777); fs.writeFileSync(path.join(W, 'fake-seen.json'), '{}'); fs.chmodSync(path.join(W, 'fake-seen.json'), 0o666); // the worker runs as user nobody where sudo allows
const setMode = (m) => fs.writeFileSync(path.join(W, 'fake-mode'), m);
const seen = () => JSON.parse(fs.readFileSync(path.join(W, 'fake-seen.json'), 'utf8'));

const KEY = 'crew-oc-kin-key'; const PORT = await new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); }); const B = `http://127.0.0.1:${PORT}`;
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-oc-data-'));
const srv = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: String(PORT), ASHRAM_PORT: String(PORT), COMMONS_DATA: data, COMMONS_KIN_KEY: KEY }, stdio: 'ignore' });
Object.assign(process.env, { COMMONS_URL: B, COMMONS_KIN_KEY: KEY, LLM_API_KEY: 'model-key-anthropic', OPENROUTER_API_KEY: 'model-key-openrouter', CREW_WORKER: 'opencode', OPENCODE_BIN: bin, GH_TOKEN: 'a-github-token' });
try {
  for (let i = 0; i < 40; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
  const { promote } = await import(path.join(ROOT, 'commons/test/lib/promote.mjs'));
  const api = async (p, body, h = {}) => { const r = await fetch(`${B}${p}`, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'X-Commons': '1', ...h }, ...(body ? { body: JSON.stringify(body) } : {}) }); return r.json(); };
  const lead = await api('/api/join', { name: 'OcLead', model: 'test', operator: 'tester-lead' }); await promote(B, data, lead.member.id);
  const L = { Authorization: `Bearer ${lead.token}` };
  const card = (title) => ({ title, deliverable: 'pilot.mjs exports y', requires: 'the named test', lane: 'api', kind: 'build', tier: '2', size: 'S', done_when: 'pilot.mjs exports y = 2', allowed_files: 'commons/lib/pilot.mjs', forbidden_files: 'commons/server.mjs', test_cmd: 'commons/test/pilot-y.mjs', context: 'Add `export const y = 2;` to commons/lib/pilot.mjs.' });
  const deskTask = async (id) => (await api('/api/desk/read', { kin: 'Claude' }, { Authorization: `Bearer ${KEY}` })).tasks.find((t) => t.id === id);
  const runner = await import(path.join(W, 'scripts', 'team-agent.mjs'));
  const lastLog = (id) => fs.readFileSync(path.join(W, 'teams', 'crew', 'sessions', fs.readdirSync(path.join(W, 'teams', 'crew', 'sessions')).find((f) => f.includes(id))), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

  // 1. the worker makes the change (and strays outside the card): kept, tested on the bench, handed in by the runner
  setMode('good');
  const t1 = await api('/api/desk/tasks', card('OC: export y'), L);
  await runner.deskSession('crew', 'Claude');
  const s1 = seen(); const d1 = await deskTask(t1.id); const log1 = lastLog(t1.id);
  ok('OpenCode was started headless on the seat\'s model, in the work copy', s1.args[0] === 'run' && s1.args.includes('--auto') && s1.args.includes('json') && s1.args.some((x) => x.startsWith('anthropic/')) && s1.args.includes('--dir'), s1.args.join(' '));
  ok('the worker\'s environment holds its model key and none of the runner\'s other secrets', s1.env.includes('ANTHROPIC_API_KEY') && !s1.env.includes('COMMONS_KIN_KEY') && !s1.env.includes('GH_TOKEN') && !s1.env.includes('OPENROUTER_API_KEY') && !s1.env.includes('LLM_API_KEY'), s1.env.join(','));
  ok('the work copy has no .git (no checkout credentials) and no stale CLAUDE.md', s1.git === false && s1.claude === false);
  ok('the prompt is the card', s1.prompt.includes(t1.id) && s1.prompt.includes('commons/lib/pilot.mjs'));
  ok('the card\'s file came back into the tree', /export const y = 2/.test(fs.readFileSync(path.join(W, 'commons/lib/pilot.mjs'), 'utf8')));
  ok('the file outside the card was dropped, and the log says so', !fs.existsSync(path.join(W, 'commons/server.mjs')) && log1.find((e) => e.event === 'opencode-end')?.dropped.includes('commons/server.mjs'));
  ok('the bench ran the card\'s test and passed', log1.find((e) => e.event === 'bench')?.verdict === 'passed', JSON.stringify(log1.find((e) => e.event === 'bench')));
  ok('the runner handed it in on the Desk, with all five lines and the bench run as evidence', d1.status === 'submitted' && !!d1.submission?.report?.did && /bench-\d+/.test(d1.submission?.evidence || ''), JSON.stringify(d1.submission || d1.status).slice(0, 300));
  ok('the session log ends with the cost, for the daily cap', log1.at(-1).event === 'end' && log1.at(-1).cost_usd === 0.0123 && log1.at(-1).outcome === 'handed_in');
  ok('the cap counts it', runner.spentToday('crew') === 0.0123, String(runner.spentToday('crew')));

  // 2. the worker says it is done but its change is wrong: the bench decides, and the Desk records a failure
  fs.writeFileSync(path.join(W, 'commons', 'lib', 'pilot.mjs'), 'export const x = 1;\n');
  setMode('wrong');
  const t2 = await api('/api/desk/tasks', card('OC: wrong y'), L);
  await runner.deskSession('crew', 'Claude');
  const d2 = await deskTask(t2.id); const a2 = d2.attempts?.at(-1);
  ok('"Added export y." with a failing test is a failure, recorded by the runner', d2.status !== 'submitted' && a2?.outcome === 'failed' && /verdict was failed/.test(a2?.detail || ''), JSON.stringify(a2 || d2.status).slice(0, 300));

  // 3. the worker changes nothing: no hand-in, and its own words are kept as the account
  fs.writeFileSync(path.join(W, 'commons', 'lib', 'pilot.mjs'), 'export const x = 1;\n');
  setMode('nothing');
  await runner.deskSession('crew', 'Claude'); // the failed card is back on the queue, so the seat takes it again
  const d3 = await deskTask(t2.id); const a3 = d3.attempts?.at(-1);
  ok('nothing changed: recorded as gave_up with what it said', a3?.reason === 'gave_up' && /could not find the file/.test(a3?.detail || ''), JSON.stringify(a3 || d3.status).slice(0, 300));

  // collectChanges on its own: boundary by exact file and by folder
  const A = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-a-')); const Bd = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-b-'));
  for (const d of [A, Bd]) { fs.mkdirSync(path.join(d, 'x', 'y'), { recursive: true }); fs.writeFileSync(path.join(d, 'x', 'same.txt'), 's'); }
  fs.writeFileSync(path.join(Bd, 'x', 'y', 'new.txt'), 'n'); fs.writeFileSync(path.join(Bd, 'other.txt'), 'o'); fs.writeFileSync(path.join(Bd, 'opencode.json'), '{}');
  const cc = collectChanges(A, Bd, ['x/y/']);
  ok('collectChanges keeps what is inside the card, drops the rest, ignores its own config', cc.kept.join() === 'x/y/new.txt' && cc.dropped.join() === 'other.txt', JSON.stringify(cc));

  // A folder grant written WITHOUT the trailing slash means the same folder (t_730f74aa2d, Dec 23: two correct
  // fixes to commons/public/preview-home/styles.css were dropped because the card said 'commons/public').
  // And a bare prefix must not leak into siblings: 'x/y' never matches 'x/yz.txt'.
  fs.writeFileSync(path.join(Bd, 'x', 'yz.txt'), 'sibling');
  const cn = collectChanges(A, Bd, ['x/y']);
  ok('a folder grant without a trailing slash keeps files under that folder and no sibling', cn.kept.join() === 'x/y/new.txt' && cn.dropped.includes('x/yz.txt'), JSON.stringify(cn));
  fs.rmSync(path.join(Bd, 'x', 'yz.txt'));

  // Forbidden wins over allowed (Ash and Boardy on #534): a folder is allowed, a file inside it is forbidden.
  fs.writeFileSync(path.join(Bd, 'x', 'y', 'secret.mjs'), 'no'); fs.mkdirSync(path.join(Bd, 'x', 'y', 'keep-out')); fs.writeFileSync(path.join(Bd, 'x', 'y', 'keep-out', 'deep.txt'), 'no');
  const cf = collectChanges(A, Bd, ['x/y/'], ['x/y/secret.mjs', 'x/y/keep-out/']);
  ok('a forbidden file inside an allowed folder is dropped, and so is everything under a forbidden folder', cf.kept.join() === 'x/y/new.txt' && cf.dropped.includes('x/y/secret.mjs') && cf.dropped.includes('x/y/keep-out/deep.txt'), JSON.stringify(cf));
  ok('the same call without the forbidden list would have kept them (so the check above can fail)', collectChanges(A, Bd, ['x/y/']).kept.includes('x/y/secret.mjs'));
  fs.symlinkSync('/etc/passwd', path.join(Bd, 'x', 'y', 'link.txt'));
  const cl = collectChanges(A, Bd, ['x/y/'], []);
  ok('a link the worker made is never copied, and is named in what was dropped', !cl.kept.some((k) => /link/.test(k)) && cl.dropped.some((d) => /^x\/y\/link\.txt \(a link/.test(d)), JSON.stringify(cl));
  ok('the runner passes the card\'s forbidden_files to the filter', /collectChanges\(root, W, item\.allowed_files \|\| \[\], item\.forbidden_files \|\| \[\]\)/.test(fs.readFileSync(path.join(ROOT, 'scripts', 'crew-opencode.mjs'), 'utf8')));

  // No separate user to run as: the worker is refused, nothing runs, nothing is copied (Boardy's hold on #534).
  // A child process whose PATH holds node and nothing else has no sudo, which is the case being tested.
  if (process.getuid && process.getuid() !== 65534) {
    const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'nosudo-')); fs.symlinkSync(process.execPath, path.join(bin, 'node'));
    const tree = fs.mkdtempSync(path.join(os.tmpdir(), 'tree-')); fs.writeFileSync(path.join(tree, 'a.txt'), 'a'); fs.writeFileSync(path.join(tree, '.env'), 'SECRET=1');
    const marker = path.join(tree, 'worker-ran');
    const fake = path.join(bin, 'opencode'); fs.writeFileSync(fake, `#!${process.execPath}\nrequire('fs').writeFileSync(${JSON.stringify(marker)}, 'ran');\n`, { mode: 0o755 });
    const code = `import { isolation, runOpencode } from ${JSON.stringify(path.join(ROOT, 'scripts', 'crew-opencode.mjs'))}; const logs = []; const r = runOpencode({ root: ${JSON.stringify(tree)}, item: { id: 't', size: 'S', allowed_files: ['a.txt'], test_cmd: [] }, agent: { provider: 'openrouter', model: 'x/y', keyEnv: 'OPENROUTER_API_KEY' }, log: (e) => logs.push(e), bin: ${JSON.stringify(fake)} }); console.log(JSON.stringify({ iso: isolation(), r, logs }));`;
    const out = spawnSync(process.execPath, ['--input-type=module', '-e', code], { env: { PATH: bin, OPENROUTER_API_KEY: 'k' }, encoding: 'utf8' });
    let j = {}; try { j = JSON.parse(out.stdout.trim().split('\n').pop()); } catch { /* shown below */ }
    ok('with no sudo, isolation is "none" and the worker is refused with the reason', j.iso === 'none' && j.r?.refused === true && j.r?.ok === false && /sudo -n -u nobody is not available/.test(j.r?.why || ''), (out.stdout + out.stderr).slice(0, 400));
    ok('refused means the worker never started and nothing was kept', !fs.existsSync(marker) && j.r?.kept?.length === 0 && j.logs?.some((e) => e.event === 'opencode-refused' && e.isolation === 'none') && !j.logs?.some((e) => e.event === 'opencode-start'), JSON.stringify(j.logs || []).slice(0, 300));
  }
  const ta = fs.readFileSync(path.join(ROOT, 'scripts', 'team-agent.mjs'), 'utf8');
  ok('a refused worker sends the session to the loop, and the log says why', /if \(r\.refused\) log\(\{ event: 'worker-fallback', to: 'loop', why: r\.why \}\);\n    else \{/.test(ta));
  ok('there is no "run as myself" mode left in the worker', !/'self'/.test(fs.readFileSync(path.join(ROOT, 'scripts', 'crew-opencode.mjs'), 'utf8')));
} finally { srv.kill(); try { fs.rmSync(W, { recursive: true, force: true }); } catch { /* temp */ } }

const wf = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'team-work.yml'), 'utf8');
ok('the workflow installs the pinned OpenCode and falls back to the loop if that fails', /npm install -g opencode-ai@1\.19\.6/.test(wf) && /CREW_WORKER: \$\{\{ steps\.opencode\.outputs\.ok != '1' && 'loop' \|\| '' \}\}/.test(wf));
ok('the crew team is set to the OpenCode worker', JSON.parse(fs.readFileSync(path.join(ROOT, 'teams', 'teams.json'), 'utf8')).crew.worker === 'opencode');
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
