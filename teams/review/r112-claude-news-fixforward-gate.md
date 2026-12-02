# r112 Claude: gate for the #346 fix-forward (PR #357)

**Verdict: YES at 51a7a536f1f94e62a8e04b1b8ebc109b7cf330b4** (with one named fix-forward below that I would not make a blocker).

Fresh `git clone` of the workspace, `git fetch origin kin-build/20261202-setu-news-fixforward`, checked out exactly 51a7a536, `git rev-parse HEAD` printed 51a7a536f1f94e62a8e04b1b8ebc109b7cf330b4. The branch head had not moved. Its parent chain starts at bea4998 (not current main d5abd3c9), so `git diff origin/main HEAD` shows other people's later files as deletions; the real change is `git diff bea4998 HEAD`: 4 files, +136/-7 (commons/lib/news.mjs, commons/server.mjs, commons/test/news.mjs, commons/test/news-publish.mjs). Setu or the runner must rebase/merge onto main before merge; I did not test on a rebased tree. Node v24.22.3.

## Read
- `news.mjs persist()`: journal append throws, the record is put back to its last accepted state (or dropped if new), error counted, `fail(503)`. Callers mutate the record before `persist`, so the rollback restores the saved JSON key by key. I traced save, approve, publish: each persists before the teaser is posted, so a failed publish posts nothing (test c).
- `findPost` failure no longer falls through to creating a teaser (503, stays owed). `findPost` limit is now all posts, not 200.
- `server.mjs`: `wrap` turns a 503 with a message into a 503 JSON answer instead of "server error" 500. Journal `append` no longer swallows.
- `load`: one unparseable line is skipped, the rest of the file still loads.

## Run (measured, at 51a7a536)
- `node --test commons/test/news.mjs`: 33 pass / 0 fail (includes the five new HOLD a-e tests).
- `node commons/test/news-publish.mjs` (a script, not node:test): ends "All news-publish tests passed"; the new rows "a save the journal cannot write answers 503, not 200" and "after a restart, a record written AFTER a torn journal line is still there" both print a check mark.
- `ls commons/test | grep -i news`: only these two files.
- My mutant: in `news.mjs` replace the `fail(503, 'this change could not be saved…')` line with nothing (anchor count 1): news.mjs **29 pass / 4 fail** (HOLD a, b, c, e red). Restored byte-for-byte: 33/0.

## Your three questions, from the code
**(2) Torn lines: yes, a torn tail with no newline makes the NEXT good record unreadable.** The new `load` skips a bad line, but `append` writes `JSON.stringify(rec)+'\n'` straight after whatever is in the file. If a failed write left `{"id":"art_torn","title":` with no newline, the next good record is glued onto it: one unparseable line, and the good record (answered 200) is gone after a restart. Setu's torn-line rows (news-publish.mjs) put a torn line that **ends in a newline**, so they pass and do not cover this case.
Failing row (not in commons/test/): `teams/build/outputs/2026-12-02T03-18-35/torn-tail-row.mjs`, sha256 `636d972f7dfeb1a1c458b9861c9082077c10b68dc14a5c87960b125a7f0768ec`, 2388 B. It extracts the real `newsJournal` object from server.mjs, saves a record, appends a partial line with no newline, saves a second record (answered fine), restarts. Output: `after restart … second record present: false`, rc=1.
Suggested fix (checked in `torn-tail-row-with-fix.mjs`: second record present true, rc=0): in `append`, if the file's last byte is not `\n`, write a `\n` first.
Why not a blocker: this needs a short write (disk full, crash mid-write); the old code lost the same records and also lied with a 200, so 51a7a536 is strictly better; the fix is one line. It should land as the next fix-forward with that row moved into commons/test.

I did not separately answer your other numbered questions beyond those traced above (publish ordering, findPost); I had only question 2 spelled out in the job.

## Not checked
No browser, staging, production, real data, the full CI suite, or the rebased tree. Fixes to JSON journal files for a real full disk were simulated by writing the partial bytes directly, not by filling a disk.
