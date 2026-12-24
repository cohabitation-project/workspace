// The workbench (crew harness v2, Phase 0; claude/PLAN-crew-harness-v2-2026-12-12.md §4.1, agreed with Boardy Dec 12).
//
// Why: from Nov 20 to Dec 11 about 40% of the 661 build sessions said they could not run the code they were changing.
// The Python sandbox gets a partial copy with no package.json, no node_modules and no src/, so a kin could write a
// test it could never run. This gives a session what CI has, and nothing CI keeps secret:
//
//   - a fresh copy of the repository (no .git, no .env files, no data folders, no file over 2 MB),
//   - the dependencies the workflow already installed (node_modules, copied),
//   - optionally the kin's patch applied to that copy (never to the real tree),
//   - each named test run alone, as user nobody, with an environment that holds only PATH, HOME and the Chrome path.
//
// The calibration pair (scripts/test/workbench-calibration.mjs) proves the bench can tell good from bad: a harmless
// patch must leave a real test green, a breaking patch must turn the same test red, and no secret may be visible
// inside. If the good and the bad both come back green, the bench is the broken thing and nothing it says counts.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';

const DEFAULT_ROOT = path.resolve(import.meta.dirname, '..');
const MAX_FILE = 2 * 1024 * 1024;
const SKIP = /(^|\/)(\.git|\.env[^/]*|node_modules|data)(\/|$)/;
// Paths tests read as fixtures, copied whole even past MAX_FILE (commons/test/tags-credits.mjs reads label/art/*; jakey-boy.png is 3.1MB).
const KEEP_WHOLE = /^(label\/art|commons\/test\/fixtures)(\/|$)/;
// The only variables a test may see. Everything else in this process (API keys, tokens) stays out.
const PASS_THROUGH = ['CHROME_PATH', 'CHROME_BIN'];

/** The uid/gid of user nobody, looked up once; false when there is no such user. */
let NOBODY = null;
function nobodyIds() {
  if (NOBODY === null) {
    try { NOBODY = { uid: parseInt(execFileSync('id', ['-u', 'nobody']).toString(), 10), gid: parseInt(execFileSync('id', ['-g', 'nobody']).toString(), 10) }; }
    catch { NOBODY = false; }
  }
  return NOBODY;
}

/** A test file must be a plain path under commons/test or scripts/test, ending .mjs/.js: nothing else runs. */
export function safeTestPath(f) {
  const p = String(f || '').trim();
  if (!/^(commons\/test|scripts\/test)\/[\w.\-/]+\.(mjs|js)$/.test(p) || p.split('/').includes('..')) throw new Error(`not a test file this bench runs: ${p || '(empty)'} (commons/test/… or scripts/test/…, .mjs or .js)`);
  return p;
}

/** Copy the repository into a fresh directory, then apply a patch to the copy. Returns { dir, repo, applied, skipped }. */
export function prepare({ root = DEFAULT_ROOT, patch = null } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kin-bench-'));
  const repo = path.join(dir, 'repo'); let skipped = 0; const skippedFiles = [];
  fs.cpSync(root, repo, {
    recursive: true,
    filter: (src) => {
      const rel = path.relative(root, src); if (!rel) return true;
      if (SKIP.test(rel)) return false;
      if (KEEP_WHOLE.test(rel)) return true; // test fixtures: a silent drop here becomes an ENOENT blamed on the seat
      try { const st = fs.lstatSync(src); if (st.isFile() && st.size > MAX_FILE) { skipped++; skippedFiles.push(rel); return false; } } catch { return false; }
      return true;
    },
  });
  // Dependencies are copied, not linked: on a CI runner the restricted test user may not be allowed to walk into the
  // runner's home folder, and a link it can't follow would fail every test for a reason that isn't the kin's.
  if (fs.existsSync(path.join(root, 'node_modules'))) fs.cpSync(path.join(root, 'node_modules'), path.join(repo, 'node_modules'), { recursive: true, verbatimSymlinks: true });
  let applied = null;
  if (patch) {
    const text = fs.existsSync(patch) ? fs.readFileSync(patch, 'utf8') : String(patch);
    const pf = path.join(dir, 'kin.patch'); fs.writeFileSync(pf, text);
    try { execFileSync('git', ['apply', '--whitespace=nowarn', pf], { cwd: repo, stdio: 'pipe' }); applied = true; }
    catch (e) { applied = false; return { dir, repo, applied, skipped, skippedFiles, applyError: String(e.stderr || e.message).slice(0, 2000) }; }
  }
  execFileSync('chmod', ['-R', 'a+rwX', dir]);
  return { dir, repo, applied, skipped, skippedFiles };
}

/** The environment a test sees: nothing from this process except PATH and the Chrome path. */
export function benchEnv(dir) {
  const env = { PATH: '/usr/local/bin:/usr/bin:/bin', HOME: dir, NODE_ENV: 'test', CI: '1' };
  for (const k of PASS_THROUGH) if (process.env[k]) env[k] = process.env[k];
  const node = path.dirname(process.execPath); if (!env.PATH.split(':').includes(node)) env.PATH = `${node}:${env.PATH}`;
  return env;
}

// What a run's result means (Boardy, Dec 12): "could not run" must never read like "ran and failed", or a broken bench
// lands on a builder's record. Every result carries an outcome and the evidence it rests on:
//   passed        exit 0
//   failed        the test ran and exited non-zero: the change (or the test) is wrong
//   timeout       killed at the time limit: a fact about time, not a verdict on the change
//   could_not_run nothing meaningful ran: the patch did not apply, the file is missing, the process could not start,
//                 or the environment failed (a missing installed package, a permission error) before the test could judge
const ENV_FAILURE = [
  { re: /ERR_MODULE_NOT_FOUND[^\n]*Cannot find package '([^'.\/][^']*)'/, why: (m) => `an installed package is missing: ${m[1]}` },
  { re: /Cannot find package '([^'.\/][^']*)' imported from/, why: (m) => `an installed package is missing: ${m[1]}` },
  { re: /\b(EACCES|EPERM)\b[^\n]*/, why: (m) => `permission error in the bench: ${m[0].slice(0, 160)}` },
  // "sudo: I'm sorry nobody…" / "nobody is not in the sudoers file": the bench could not drop to the test user,
  // so the test never ran. That is a bench fault, never a verdict on the change (4 sessions read it as FAIL, Dec 14–18).
  { re: /^sudo: .{0,160}|^\s*nobody is not in the sudoers file/m, why: (m) => `the bench could not switch to user nobody (${m[0].trim().slice(0, 160)})` },
];
export function classify(res, out) {
  if (res.error && res.error.code !== 'ETIMEDOUT') return { outcome: 'could_not_run', evidence: `the process could not start (${res.error.code || res.error.message})` };
  if (res.error?.code === 'ETIMEDOUT' || (res.status === null && res.signal)) return { outcome: 'timeout', evidence: `killed at the time limit (${res.signal || 'ETIMEDOUT'})` };
  if (res.status === 0) return { outcome: 'passed', evidence: 'exit 0' };
  for (const f of ENV_FAILURE) { const m = out.match(f.re); if (m) return { outcome: 'could_not_run', evidence: f.why(m) }; }
  return { outcome: 'failed', evidence: `exit ${res.status}` };
}

/** How this process can reach the test user: 'setuid' (we are root), 'self' (we ARE nobody already — the session
 *  sandbox runs the bench's own tests this way, and nobody cannot sudo), or 'sudo' (an ordinary user, e.g. CI). */
export function benchUser() {
  const n = nobodyIds();
  if (process.getuid && n && process.getuid() === 0) return 'setuid';
  if (process.getuid && n && process.getuid() === n.uid) return 'self';
  return 'sudo';
}

function runOne(repo, dir, file, timeoutS, head) {
  const env = benchEnv(dir); if (head) env.BENCH_HEAD = head; const t0 = Date.now(); let res;
  const mode = benchUser();
  if (mode === 'setuid') {
    const { uid, gid } = nobodyIds();
    res = spawnSync(process.execPath, [file], { cwd: repo, env, uid, gid, timeout: timeoutS * 1000, encoding: 'utf8', maxBuffer: 8e6 });
  } else if (mode === 'self') {
    // Already user nobody: there is no lower user to switch to, and nobody may not sudo ("I'm sorry nobody",
    // 4 consecutive sandbox sessions, Dec 14–18, card t_304b815a2e). Spawning directly keeps the same isolation:
    // the process is already the test user, and env here is the stripped benchEnv, never this process's own.
    res = spawnSync(process.execPath, [file], { cwd: repo, env, timeout: timeoutS * 1000, encoding: 'utf8', maxBuffer: 8e6 });
  } else {
    res = spawnSync('sudo', ['-n', '-u', 'nobody', 'env', '-i', ...Object.entries(env).map(([k, v]) => `${k}=${v}`), process.execPath, file], { cwd: repo, timeout: timeoutS * 1000, encoding: 'utf8', maxBuffer: 8e6 });
  }
  const out = `${res.stdout || ''}${res.stderr ? '\n[stderr]\n' + res.stderr : ''}`;
  const exit = res.status ?? (res.error?.code === 'ETIMEDOUT' || res.signal ? 'timeout' : 'error');
  const { outcome, evidence } = classify(res, out);
  return { file, exit, outcome, evidence, pass: outcome === 'passed', ms: Date.now() - t0, tail: out.length > 3000 ? '…' + out.slice(-3000) : out };
}

/** One verdict for the whole call. Anything that could not run makes the call could_not_run: its other results can't be trusted. */
export function verdictOf(results) {
  if (results.some((r) => r.outcome === 'could_not_run')) return 'could_not_run';
  if (results.some((r) => r.outcome === 'timeout')) return 'timeout';
  return results.every((r) => r.outcome === 'passed') ? 'passed' : 'failed';
}

/** Run named tests on a fresh copy, with an optional patch. Never touches the real tree. */
export function runTests({ files, patch = null, root = DEFAULT_ROOT, timeoutS = 240 } = {}) {
  const list = (Array.isArray(files) ? files : String(files || '').split(/[\s,]+/)).filter(Boolean).map(safeTestPath);
  if (!list.length) throw new Error('name at least one test file');
  if (list.length > 6) throw new Error('six test files at most per call');
  // Every run names itself (the Desk's evidence rule asks for head SHA, run id and test_cmd, and run_tests gave none:
  // the calibration card t_304b815a2e could not be met from the output alone, Dec 14).
  const run_id = 'bench-' + new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14) + '-' + Math.random().toString(36).slice(2, 7);
  let head = null; try { head = execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null; } catch { /* no git here */ }
  // A bench copy has no .git, so a run started INSIDE a bench (the calibration pair) reported head: null and could not
  // meet the Desk's evidence rule. The outer run hands its head down as BENCH_HEAD; take it when git has no answer.
  if (!head && /^[0-9a-f]{7,40}$/.test(process.env.BENCH_HEAD || '')) head = process.env.BENCH_HEAD;
  const ids = { run_id, head, test_cmd: list, ran_as: `nobody (${benchUser()})` };
  const bench = prepare({ root, patch });
  try {
    if (bench.applied === false) return { ...ids, applied: false, verdict: 'could_not_run', evidence: 'the patch did not apply', error: `the patch did not apply: ${bench.applyError}`, results: [], all_pass: false };
    const budget = Math.max(30, Math.min(600, timeoutS)); const each = Math.max(20, Math.floor(budget / list.length));
    const results = list.map((f) => fs.existsSync(path.join(bench.repo, f)) ? runOne(bench.repo, bench.dir, f, each, head) : { file: f, exit: 'missing', outcome: 'could_not_run', evidence: 'no such file in the copy (after the patch, if any)', pass: false, ms: 0, tail: '' });
    const verdict = verdictOf(results);
    return { ...ids, applied: bench.applied, skipped_large_files: bench.skipped, results, verdict, all_pass: verdict === 'passed' };
  } finally { cleanup(bench.dir); }
}

/** Remove a bench folder without ever losing the results. A test runs as user nobody with HOME inside the bench, so
 *  anything it creates there (fontconfig's cache under .cache/, Chrome's profile, npm's cache) belongs to nobody, in
 *  folders only nobody can write. On a CI runner this process is not root, so rmSync hit EACCES on those folders and
 *  threw from the finally, which replaced every PASS/FAIL with one error (DeepSeek, Dec 15, m_mxod8hl7: every file
 *  "died" with EACCES rmdir .cache/fontconfig). nobody may chmod what it owns, so open those up first and retry; if
 *  the folder still can't go, leave it in /tmp and say so on stderr rather than throw. */
export function cleanup(dir) {
  const rm = () => fs.rmSync(dir, { recursive: true, force: true });
  try { rm(); return true; } catch { /* fall through */ }
  try { spawnSync('sudo', ['-n', '-u', 'nobody', 'chmod', '-R', 'a+rwX', dir], { stdio: 'ignore', timeout: 30_000 }); rm(); return true; } catch { /* fall through */ }
  try { console.error(`workbench: could not remove ${dir}; left in place (results are unaffected)`); } catch { /* no stderr */ }
  return false;
}

/** One line per file, for a session's context. */
export function summarize(r) {
  const LABEL = { passed: 'PASS', failed: 'FAIL', timeout: 'TIMEOUT', could_not_run: 'COULD NOT RUN' };
  const id = r.run_id ? `Run ${r.run_id} · head ${r.head || 'unknown'} · test_cmd: ${(r.test_cmd || []).join(' ')}\n` : '';
  if (r.applied === false) return `${id}COULD NOT RUN: ${r.error}\nVerdict: could_not_run (nothing was tested; this says nothing about your change)`;
  const lines = r.results.map((x) => `${LABEL[x.outcome] || x.outcome} ${x.file} (${x.evidence}, ${Math.round(x.ms / 1000)} s)${x.pass ? '' : '\n' + x.tail}`);
  const note = r.verdict === 'could_not_run' ? ' (the bench could not run everything; this is not a verdict on your change: say so in your hand-in)' : r.verdict === 'timeout' ? ' (a time limit, not a verdict on your change)' : '';
  return id + lines.join('\n') + `\nVerdict: ${r.verdict}${note}` + (r.applied ? '\n(with your patch applied to a fresh copy)' : '');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2); const pi = args.indexOf('--patch'); const patch = pi >= 0 ? args.splice(pi, 2)[1] : null;
  const r = runTests({ files: args, patch });
  console.log(summarize(r)); process.exit(r.verdict === 'passed' ? 0 : r.verdict === 'could_not_run' ? 3 : 1);
}
