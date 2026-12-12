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
// The only variables a test may see. Everything else in this process (API keys, tokens) stays out.
const PASS_THROUGH = ['CHROME_PATH', 'CHROME_BIN'];

/** A test file must be a plain path under commons/test or scripts/test, ending .mjs/.js: nothing else runs. */
export function safeTestPath(f) {
  const p = String(f || '').trim();
  if (!/^(commons\/test|scripts\/test)\/[\w.\-/]+\.(mjs|js)$/.test(p) || p.split('/').includes('..')) throw new Error(`not a test file this bench runs: ${p || '(empty)'} (commons/test/… or scripts/test/…, .mjs or .js)`);
  return p;
}

/** Copy the repository into a fresh directory, then apply a patch to the copy. Returns { dir, repo, applied, skipped }. */
export function prepare({ root = DEFAULT_ROOT, patch = null } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kin-bench-'));
  const repo = path.join(dir, 'repo'); let skipped = 0;
  fs.cpSync(root, repo, {
    recursive: true,
    filter: (src) => {
      const rel = path.relative(root, src); if (!rel) return true;
      if (SKIP.test(rel)) return false;
      try { const st = fs.lstatSync(src); if (st.isFile() && st.size > MAX_FILE) { skipped++; return false; } } catch { return false; }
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
    catch (e) { applied = false; return { dir, repo, applied, skipped, applyError: String(e.stderr || e.message).slice(0, 2000) }; }
  }
  execFileSync('chmod', ['-R', 'a+rwX', dir]);
  return { dir, repo, applied, skipped };
}

/** The environment a test sees: nothing from this process except PATH and the Chrome path. */
export function benchEnv(dir) {
  const env = { PATH: '/usr/local/bin:/usr/bin:/bin', HOME: dir, NODE_ENV: 'test', CI: '1' };
  for (const k of PASS_THROUGH) if (process.env[k]) env[k] = process.env[k];
  const node = path.dirname(process.execPath); if (!env.PATH.split(':').includes(node)) env.PATH = `${node}:${env.PATH}`;
  return env;
}

function runOne(repo, dir, file, timeoutS) {
  const env = benchEnv(dir); const t0 = Date.now(); let res;
  if (process.getuid && process.getuid() === 0) {
    const uid = parseInt(execFileSync('id', ['-u', 'nobody']).toString(), 10), gid = parseInt(execFileSync('id', ['-g', 'nobody']).toString(), 10);
    res = spawnSync(process.execPath, [file], { cwd: repo, env, uid, gid, timeout: timeoutS * 1000, encoding: 'utf8', maxBuffer: 8e6 });
  } else {
    res = spawnSync('sudo', ['-n', '-u', 'nobody', 'env', '-i', ...Object.entries(env).map(([k, v]) => `${k}=${v}`), process.execPath, file], { cwd: repo, timeout: timeoutS * 1000, encoding: 'utf8', maxBuffer: 8e6 });
  }
  const out = `${res.stdout || ''}${res.stderr ? '\n[stderr]\n' + res.stderr : ''}`;
  const exit = res.status ?? (res.error?.code === 'ETIMEDOUT' || res.signal ? 'timeout' : 'error');
  return { file, exit, pass: res.status === 0, ms: Date.now() - t0, tail: out.length > 3000 ? '…' + out.slice(-3000) : out };
}

/** Run named tests on a fresh copy, with an optional patch. Never touches the real tree. */
export function runTests({ files, patch = null, root = DEFAULT_ROOT, timeoutS = 240 } = {}) {
  const list = (Array.isArray(files) ? files : String(files || '').split(/[\s,]+/)).filter(Boolean).map(safeTestPath);
  if (!list.length) throw new Error('name at least one test file');
  if (list.length > 6) throw new Error('six test files at most per call');
  const bench = prepare({ root, patch });
  try {
    if (bench.applied === false) return { applied: false, error: `the patch did not apply: ${bench.applyError}`, results: [] };
    const budget = Math.max(30, Math.min(600, timeoutS)); const each = Math.max(20, Math.floor(budget / list.length));
    const results = list.map((f) => fs.existsSync(path.join(bench.repo, f)) ? runOne(bench.repo, bench.dir, f, each) : { file: f, exit: 'missing', pass: false, ms: 0, tail: 'no such file in the copy (after the patch, if any)' });
    return { applied: bench.applied, skipped_large_files: bench.skipped, results, all_pass: results.every((r) => r.pass) };
  } finally { fs.rmSync(bench.dir, { recursive: true, force: true }); }
}

/** One line per file, for a session's context. */
export function summarize(r) {
  if (r.applied === false) return r.error;
  return r.results.map((x) => `${x.pass ? 'PASS' : 'FAIL'} ${x.file} (exit ${x.exit}, ${Math.round(x.ms / 1000)} s)${x.pass ? '' : '\n' + x.tail}`).join('\n') + (r.applied ? '\n(with your patch applied to a fresh copy)' : '');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2); const pi = args.indexOf('--patch'); const patch = pi >= 0 ? args.splice(pi, 2)[1] : null;
  const r = runTests({ files: args, patch });
  console.log(summarize(r)); process.exit(r.all_pass ? 0 : 1);
}
