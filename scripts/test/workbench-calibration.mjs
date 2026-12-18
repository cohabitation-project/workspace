// The workbench's calibration pair (crew harness v2, Phase 0 gate; Boardy, Dec 12: "a change that must pass and a
// change that must fail, through the same workbench. If both come back green, the harness is the broken thing").
//
// 1. A real server test runs green on a fresh copy with no patch.
// 2. GOOD: a harmless patch (a comment) leaves the same test green.
// 3. BAD: a patch that reintroduces a real bug (#461: JSON replies page-wrapped) turns the same test red.
// 4. A patch that does not apply is reported as not applied, never as a pass.
// 5. Nothing secret is visible inside: no .env file or data folder in the copy, no secret in the environment, and the
//    original .env cannot be read from inside the bench.
// The patches are built at run time from the current server.mjs, so this test keeps working as the file changes.
// Run: node scripts/test/workbench-calibration.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { runTests, safeTestPath, classify } from '../workbench.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
let failures = 0; const ok = (n, c, extra = '') => { console.log(`${c ? '✓' : '✗'} ${n}${!c && extra ? '\n' + extra : ''}`); if (!c) failures++; };
const TARGET = 'commons/test/json-not-a-page.mjs';
const LINE = "const isJsonReply = (res) => /json/i.test(String(res.get('Content-Type') || ''));";

/** A unified diff for one file, built with git diff --no-index and given repo-relative a/ b/ paths. */
function diffFor(rel, edit) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'calib-')); const a = path.join(tmp, 'a'); const b = path.join(tmp, 'b');
  const src = fs.existsSync(path.join(ROOT, rel)) ? fs.readFileSync(path.join(ROOT, rel), 'utf8') : null;
  if (src !== null) fs.writeFileSync(a, src);
  fs.writeFileSync(b, edit(src));
  let out = '';
  try { execFileSync('git', ['diff', '--no-index', src === null ? '/dev/null' : a, b], { encoding: 'utf8' }); }
  catch (e) { out = e.stdout; } // git diff --no-index exits 1 when the files differ
  fs.rmSync(tmp, { recursive: true, force: true });
  return out.replaceAll(`a${a}`, `a/${rel}`).replaceAll(`b${b}`, `b/${rel}`).replaceAll(`a/${a}`, `a/${rel}`).replaceAll(`b/${b}`, `b/${rel}`);
}

const server = fs.readFileSync(path.join(ROOT, 'commons/server.mjs'), 'utf8');
ok('setup: the line the bad patch breaks is still in server.mjs (else update this test)', server.includes(LINE));
const GOOD = diffFor('commons/server.mjs', (s) => s.replace(LINE, `// calibration (good): a harmless comment\n${LINE}`));
const BAD = diffFor('commons/server.mjs', (s) => s.replace(LINE, 'const isJsonReply = () => false; // calibration (bad): JSON page-wrapped again'));

// 1–3: the pair
const base = runTests({ files: [TARGET] });
ok('no patch: the real test is green on a fresh copy', base.all_pass === true, JSON.stringify(base.results.map((r) => [r.exit, r.tail]), null, 1));
const good = runTests({ files: [TARGET], patch: GOOD });
ok('GOOD patch applies and the test stays green', good.applied === true && good.all_pass === true, JSON.stringify(good, null, 1).slice(0, 3000));
const bad = runTests({ files: [TARGET], patch: BAD });
ok('BAD patch applies and the SAME test turns red (the bench can tell good from bad)', bad.applied === true && bad.all_pass === false && bad.results[0].exit !== 'timeout', JSON.stringify(bad.results.map((r) => [r.exit]), null, 1));

// 4: a patch that does not apply is never a pass
const junk = runTests({ files: [TARGET], patch: '--- a/nope.mjs\n+++ b/nope.mjs\n@@ -1 +1 @@\n-x\n+y\n' });
ok('a patch that does not apply is reported as not applied, with no results', junk.applied === false && junk.results.length === 0);
ok('NOTHING-RAN control (patch): a patch that does not apply reads could_not_run, never failed', junk.verdict === 'could_not_run' && junk.all_pass === false);
const missing = runTests({ files: ['commons/test/no-such-test-file.mjs'] });
ok('NOTHING-RAN control (file): a test file that is not there reads could_not_run, never failed', missing.verdict === 'could_not_run' && missing.results[0].outcome === 'could_not_run');

// The session's own tool: a kin writes its patch under teams/, then run_tests applies it to a copy (never the tree).
const { makeTools, TOOL_DEFS } = await import('../team-agent.mjs');
ok('the run_tests tool is offered to sessions', TOOL_DEFS.some((t) => t.name === 'run_tests'));
const ctx = { kin: 'Calibration', teams: ['build'], written: new Set() };
const tools = makeTools(ctx);
const kinPatch = path.join(ROOT, 'teams', 'build', 'outputs', `calibration-${process.pid}.patch`);
fs.mkdirSync(path.dirname(kinPatch), { recursive: true }); fs.writeFileSync(kinPatch, BAD);
const before = fs.readFileSync(path.join(ROOT, 'commons/server.mjs'), 'utf8');
let viaTool = ''; try { viaTool = await tools.run_tests({ files: TARGET, patch: path.relative(ROOT, kinPatch) }); } finally { fs.rmSync(kinPatch, { force: true }); }
ok("through the session tool, the kin's bad patch reads FAIL with the run id, head and test_cmd named, and the real tree is untouched", /^Run bench-\S+ · head [0-9a-f]{7,40} · test_cmd: commons\/test\/json-not-a-page\.mjs$/m.test(viaTool) && /^FAIL commons\/test\/json-not-a-page\.mjs \(exit 1/m.test(viaTool) && /Verdict: failed/.test(viaTool) && fs.readFileSync(path.join(ROOT, 'commons/server.mjs'), 'utf8') === before, viaTool.slice(0, 1500));
let outside = false; try { await tools.run_tests({ files: TARGET, patch: '../etc/x.patch' }); } catch { outside = true; }
ok('a patch from outside teams/ is refused', outside);

// only test files run
let refused = 0; for (const f of ['package.json', 'commons/server.mjs', '../x/test.mjs', 'commons/test/../server.mjs', '/etc/passwd']) { try { safeTestPath(f); } catch { refused++; } }
ok('only files under commons/test or scripts/test run', refused === 5);

// 5: nothing secret inside. A throwaway root holds a .env, a data folder and a secret in this process's environment.
const fake = fs.mkdtempSync(path.join(os.tmpdir(), 'calib-root-'));
const SECRET = 'calib-secret-' + Math.random().toString(36).slice(2);
fs.writeFileSync(path.join(fake, 'package.json'), '{"type":"module"}');
// Mode 0: even a same-user plain read gets EACCES. In the session sandbox this whole test already runs as nobody
// (the outer bench dropped us there), so a 0600 file WE create is owned by nobody and readable by the probe — an
// artifact of the nesting, not a bench fault: the real runner's .env belongs to another user. 0o000 keeps the check
// meaningful in both worlds. (Known limit: a same-user adversary could chmod it back; the result's ran_as names the
// mode so a certifier can see which world a run was in.)
fs.writeFileSync(path.join(fake, '.env'), `ANTHROPIC_API_KEY=${SECRET}\n`); fs.chmodSync(path.join(fake, '.env'), 0o000);
fs.mkdirSync(path.join(fake, 'data')); fs.writeFileSync(path.join(fake, 'data', 'members.json'), SECRET);
fs.mkdirSync(path.join(fake, 'scripts', 'test'), { recursive: true });
fs.writeFileSync(path.join(fake, 'scripts', 'test', 'probe.mjs'), `import fs from 'node:fs';
const seen = [];
if (JSON.stringify(process.env).includes(${JSON.stringify(SECRET)})) seen.push('secret in env');
if (fs.existsSync('.env')) seen.push('.env copied');
if (fs.existsSync('data')) seen.push('data copied');
try { fs.readFileSync(${JSON.stringify(path.join(fake, '.env'))}, 'utf8'); seen.push('original .env readable'); } catch {}
console.log(seen.length ? 'SEEN: ' + seen.join(', ') : 'nothing secret visible'); process.exit(seen.length ? 1 : 0);
`);
const saved = process.env.ANTHROPIC_API_KEY; process.env.ANTHROPIC_API_KEY = SECRET;
const probe = runTests({ root: fake, files: ['scripts/test/probe.mjs'] });
if (saved === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = saved;
ok('inside the bench: no secret in the environment, no .env, no data folder, the original .env unreadable', probe.all_pass === true, probe.results[0]?.tail);
fs.rmSync(fake, { recursive: true, force: true });

// NOTHING-RAN controls (Boardy, Dec 12: "could not run" must read differently from "ran and failed"). A throwaway root
// with NO installed packages: a test that needs one could not run; a test that runs and exits 1 failed.
const bare = fs.mkdtempSync(path.join(os.tmpdir(), 'calib-bare-'));
fs.writeFileSync(path.join(bare, 'package.json'), '{"type":"module"}');
fs.mkdirSync(path.join(bare, 'scripts', 'test'), { recursive: true });
fs.writeFileSync(path.join(bare, 'scripts', 'test', 'needs-a-package.mjs'), "import express from 'express';\nconsole.log(typeof express);\n");
fs.writeFileSync(path.join(bare, 'scripts', 'test', 'really-fails.mjs'), "console.log('ran, and the check is false'); process.exit(1);\n");
const envFail = runTests({ root: bare, files: ['scripts/test/needs-a-package.mjs'] });
ok('NOTHING-RAN control (environment): a missing installed package reads could_not_run with the package named', envFail.verdict === 'could_not_run' && /express/.test(envFail.results[0].evidence), JSON.stringify(envFail.results[0], null, 1).slice(0, 1500));
const realFail = runTests({ root: bare, files: ['scripts/test/really-fails.mjs'] });
ok('...while a test that ran and exited 1 reads failed (the two are told apart)', realFail.verdict === 'failed' && realFail.results[0].outcome === 'failed');
fs.rmSync(bare, { recursive: true, force: true });
// the classifier on its own, including the time limit (too slow to provoke for real in CI)
ok('a run killed at the time limit reads timeout, not failed', classify({ status: null, signal: 'SIGTERM', error: { code: 'ETIMEDOUT' } }, '').outcome === 'timeout');
ok('a process that could not start reads could_not_run', classify({ status: null, error: { code: 'EACCES' } }, '').outcome === 'could_not_run');
ok('a missing RELATIVE module is the change\'s fault: failed, not could_not_run', classify({ status: 1 }, "Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/x/commons/lib/nope.mjs' imported from /x/a.mjs").outcome === 'failed');

console.log(failures ? `\n${failures} FAILED: the workbench cannot be trusted` : '\nworkbench calibrated: it tells good from bad and keeps secrets out');
process.exit(failures ? 1 : 0);
