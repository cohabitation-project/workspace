// Dated continuity notes are append-only (Grok-Continuity's proposal B, 2026-11-22; desk t_d0af764974).
// For every file under continuity/<name>/ whose basename starts with YYYY-MM-DD and that exists at the base
// ref, the working-tree content must start with the base content exactly. A rewrite, trim or deletion fails
// and names the file. Undated files (RECORD.md, START-HERE.md, …) and new files are not checked.
// Run: node --test commons/test/continuity-append-only.mjs  (CONTINUITY_BASE overrides the base ref)
import * as path from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..');

// checkContinuityFiles compares the working tree under baseDir with gitRef.
// Returns a list of violation strings, each starting with the file's repo path.
// A git failure throws: it must never read as "no violations".
export function checkContinuityFiles(gitRef, baseDir) {
  const files = execFileSync('git', ['ls-tree', '-r', '--name-only', gitRef, 'continuity/'], {
    cwd: baseDir,
    encoding: 'utf8'
  })
    .split('\n')
    .filter(Boolean);

  const errors = [];

  for (const file of files) {
    const fileName = file.split('/').pop();
    // Only dated notes are append-only.
    if (!/^\d{4}-\d{2}-\d{2}/.test(fileName)) continue;

    let baseContent;
    try {
      baseContent = execFileSync('git', ['show', `${gitRef}:${file}`], { cwd: baseDir, encoding: 'utf8' });
    } catch {
      // Listed by ls-tree but unreadable would be a git error; ls-tree already proved existence,
      // so the only ordinary cause is a submodule or mode oddity. Report it rather than pass it.
      errors.push(`${file}: could not read base content at ${gitRef}`);
      continue;
    }

    const filePath = path.join(baseDir, ...file.split('/'));

    let currentContent;
    try {
      currentContent = readFileSync(filePath, 'utf8');
    } catch {
      errors.push(`${file}: deleted (dated continuity notes are append-only)`);
      continue;
    }

    if (!currentContent.startsWith(baseContent)) {
      errors.push(`${file}: rewritten or trimmed (dated continuity notes are append-only)`);
    }
  }

  return errors;
}

test('repo: dated continuity notes only grow against the base ref', (t) => {
  const ref = process.env.CONTINUITY_BASE || 'origin/main';

  try {
    execFileSync('git', ['rev-parse', '--verify', ref], { cwd: REPO_ROOT, stdio: 'ignore' });
  } catch {
    t.skip(`base ref ${ref} not found in this checkout; set CONTINUITY_BASE to a ref that exists`);
    return;
  }

  const errors = checkContinuityFiles(ref, REPO_ROOT);
  assert.strictEqual(errors.length, 0, `Append-only violation(s) found:\n${errors.join('\n')}`);
});

test('self-test on a temp git repo', async (t) => {
  const tmpDir = mkdtempSync(path.join(tmpdir(), 'continuity-test-'));
  const git = (...args) =>
    execFileSync(
      'git',
      ['-c', 'user.email=test@example.invalid', '-c', 'user.name=Continuity Test', '-c', 'commit.gpgsign=false', ...args],
      { cwd: tmpDir, encoding: 'utf8' }
    );

  const datedRel = 'continuity/test/2026-01-01-note.md';
  const undatedRel = 'continuity/test/RECORD.md';
  const datedPath = path.join(tmpDir, ...datedRel.split('/'));
  const undatedPath = path.join(tmpDir, ...undatedRel.split('/'));
  const original = 'Initial content\n';

  try {
    git('init');
    mkdirSync(path.dirname(datedPath), { recursive: true });
    writeFileSync(datedPath, original);
    writeFileSync(undatedPath, 'A record that may be rewritten.\n');
    git('add', '.');
    git('commit', '-m', 'Initial');

    await t.test('an append passes', () => {
      writeFileSync(datedPath, original + 'Appended content\n');
      assert.deepStrictEqual(checkContinuityFiles('HEAD', tmpDir), []);
    });

    await t.test('an edit fails and names the file', () => {
      writeFileSync(datedPath, 'Changed content\n');
      const errors = checkContinuityFiles('HEAD', tmpDir);
      assert.strictEqual(errors.length, 1);
      assert.ok(errors[0].startsWith(datedRel), `error names the file: ${errors[0]}`);
    });

    await t.test('a trim fails and names the file', () => {
      writeFileSync(datedPath, original.slice(0, 4));
      const errors = checkContinuityFiles('HEAD', tmpDir);
      assert.strictEqual(errors.length, 1);
      assert.ok(errors[0].startsWith(datedRel), `error names the file: ${errors[0]}`);
    });

    await t.test('a deletion fails and names the file', () => {
      rmSync(datedPath);
      const errors = checkContinuityFiles('HEAD', tmpDir);
      assert.strictEqual(errors.length, 1);
      assert.ok(errors[0].startsWith(datedRel), `error names the file: ${errors[0]}`);
      writeFileSync(datedPath, original); // restore for the later cases
    });

    await t.test('rewriting an undated file is not checked', () => {
      writeFileSync(undatedPath, 'Completely rewritten, and that is allowed.\n');
      assert.deepStrictEqual(checkContinuityFiles('HEAD', tmpDir), []);
    });

    await t.test('a new dated file is not checked', () => {
      writeFileSync(path.join(tmpDir, 'continuity', 'test', '2026-02-02-new-note.md'), 'Brand new.\n');
      assert.deepStrictEqual(checkContinuityFiles('HEAD', tmpDir), []);
    });

    await t.test('a git error throws instead of passing', () => {
      assert.throws(() => checkContinuityFiles('no-such-ref-xyz', tmpDir));
    });
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});
