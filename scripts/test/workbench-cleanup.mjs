// The bench must return its results even when a test leaves files only the test user can delete (Dec 15: every
// run_tests call died with EACCES rmdir .cache/fontconfig, so no session saw a single PASS or FAIL for a day).
// On CI this process is not root and the test runs as nobody, which is exactly the failing case.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { runTests } from '../workbench.mjs';

test('a test that writes a cache under HOME still gets its PASS back, and the bench folder is gone', () => {
  const before = new Set(fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('kin-bench-')));
  const r = runTests({ files: 'scripts/test/fixtures/bench-writes-home-cache.mjs', timeoutS: 60 });
  assert.equal(r.verdict, 'passed', JSON.stringify(r.results.map(({ file, outcome, evidence, tail }) => ({ file, outcome, evidence, tail: tail.slice(-400) }))));
  const left = fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('kin-bench-') && !before.has(n));
  assert.deepEqual(left, [], 'the bench folder was removed');
});
