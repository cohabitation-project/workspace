import * as path from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

// checkContinuityFiles takes a gitRef and performs the check
// It returns a list of failures (if any), or throws if there is an issue.
export function checkContinuityFiles(gitRef, baseDir = process.cwd()) {
  let files;
  try {
    // List files relative to baseDir
    files = execFileSync('git', ['ls-tree', '-r', '--name-only', gitRef, 'continuity/'], {
      cwd: baseDir,
      encoding: 'utf8'
    })
      .split('\n')
      .filter(Boolean);
  } catch (e) {
    return []; // No files found or not a git repo
  }

  const errors = [];

  for (const file of files) {
    const fileName = file.split('/').pop();
    // Only check files starting with YYYY-MM-DD
    if (!/^\d{4}-\d{2}-\d{2}/.test(fileName)) {
      continue;
    }

    let baseContent;
    try {
      baseContent = execFileSync('git', ['show', `${gitRef}:${file}`], {
        cwd: baseDir,
        encoding: 'utf8'
      });
    } catch (e) {
      // If file not in base, skip
      continue;
    }

    // Convert git path to OS path
    const filePath = file.split('/').join(path.sep);

    let currentContent;
    try {
      currentContent = readFileSync(path.join(baseDir, filePath), 'utf8');
    } catch (e) {
      errors.push(`${file}: File deleted`);
      continue;
    }

    // Must start with base content
    if (!currentContent.startsWith(baseContent)) {
      errors.push(`${file}: Content rewritten or trimmed`);
    }
  }

  return errors;
}

test('continuity-append-only', (t) => {
  const ref = process.env.CONTINUITY_BASE || 'origin/main';

  // Verify ref exists
  try {
    execFileSync('git', ['rev-parse', ref], { stdio: 'ignore' });
  } catch (e) {
    t.skip(`Skipping: ref ${ref} not found`);
    return;
  }

  const errors = checkContinuityFiles(ref);
  assert.strictEqual(errors.length, 0, `Append-only violation(s) found:\n${errors.join('\n')}`);
});

test('self-test', () => {
  const tmpDir = mkdtempSync(path.join(tmpdir(), 'continuity-test-'));

  // Setup temp git repo
  execFileSync('git', ['init'], { cwd: tmpDir });

  // Create dated file
  const fileName = '2026-01-01-note.md';
  const relativePath = 'continuity/test/' + fileName;
  const filePath = path.join(tmpDir, ...relativePath.split('/'));
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, 'Initial content\n');

  execFileSync('git', ['add', '.'], { cwd: tmpDir });
  execFileSync('git', ['commit', '-m', 'Initial'], { cwd: tmpDir });

  // 1. Append (should pass)
  writeFileSync(filePath, 'Initial content\nAppended content\n');
  let errors = checkContinuityFiles('HEAD', tmpDir);
  assert.strictEqual(errors.length, 0, 'Append should pass');

  // 2. Edit (should fail)
  writeFileSync(filePath, 'Changed content\n');
  errors = checkContinuityFiles('HEAD', tmpDir);
  assert.strictEqual(errors.length, 1, 'Edit should fail');

  // 3. Delete (should fail)
  rmSync(filePath);
  errors = checkContinuityFiles('HEAD', tmpDir);
  assert.strictEqual(errors.length, 1, 'Delete should fail');

  // Cleanup
  rmSync(tmpDir, { recursive: true, force: true });
});
