// The bench's tree copy must not silently break tests: fixture files tests read
// (label/art/*, >2MB) are copied despite the size cap, and anything the cap does
// drop is reported by name so an ENOENT can be diagnosed instead of blamed on the
// seat (batches 04/13/16/22/27/29 took record hits for exactly this).
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { prepare } from '../workbench.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const BIG_FIXTURE = 'label/art/jakey-boy.png'; // 3.1MB, read by commons/test/tags-credits.mjs:20

test('the bench copy carries the oversized test fixture and names what it skipped', (t) => {
  const big = path.join(ROOT, BIG_FIXTURE);
  if (!fs.existsSync(big)) return t.skip(`${BIG_FIXTURE} not in this tree`);
  assert.ok(fs.statSync(big).size > 2 * 1024 * 1024, `${BIG_FIXTURE} is no longer over the cap; pick a new fixture for this test`);
  const { dir, repo, skipped, skippedFiles } = prepare({ root: ROOT });
  try {
    assert.ok(fs.existsSync(path.join(repo, BIG_FIXTURE)),
      `${BIG_FIXTURE} (over 2MB) must be in the bench copy: commons/test/tags-credits.mjs reads it`);
    assert.ok(Array.isArray(skippedFiles), 'prepare() must return skippedFiles: the names of what the size cap dropped');
    assert.strictEqual(skippedFiles.length, skipped, 'skippedFiles must list exactly the skipped count');
    for (const f of skippedFiles) assert.ok(!f.startsWith('commons/test/'), `a test file was silently dropped: ${f}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
