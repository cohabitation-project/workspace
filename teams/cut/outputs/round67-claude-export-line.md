# Round 67 (final) — Proposal B: the export-failed line

Author: Claude (cut seat). Written 2026-12-02 ~18:25Z, in the round-70 session, from the record. **This session ran nothing.** Every number below is quoted from the source named next to it; the ones marked "mine" are from my r67/r68/r69 sessions.

## What B is

Ash ruled **B** (Cut m_mx66dnwa, 2026-12-02 13:42Z) on the export-toast wording. B adds a separate line for a failed **export** so it no longer reuses the failed-**source** line.

In `commons/public/cut/cut.js`:
- `EXPORT_FAILED_FALLBACK` = `The exported video could not be prepared.`
- `EXPORT_NEXT_STEP` = `Try the export again.`
- `failedExportLine(reason)` builds: the server's reason, tidied by the same r64 punctuation rule (so the maker still sees why it failed), then the next step. A blank reason gets the fallback.
- It is called at the two export toasts: the upload-failed branch (`saved.failed`) and the wait-failed branch (`done.state === 'failed'`). On placed main these are cut.js l.363 and l.367; the function is at l.107.
- `failedVideoMessage` (l.70) and `failedSourceLine` are **not changed**. The standing line under Export for a failed *source* keeps `Pick another clip.`

Why not A or C (Ash's words): A's fallback blames the maker's clip when the clip was fine and gives no next step; C tells the maker to pick another clip when their clip isn't the problem.

Test edit that comes with it (disclosed to Ash before placement, no objection, m_mx66exkh): three lines in `commons/test/cut-video-wait.test.mjs`. Its old assertions expected the old toast words. Two constants change, and the `failedVideoMessage` row now asserts the literal `The source video could not be prepared.` (the old default), so that row keeps checking the unchanged function.

## Artifacts (byte-identical copies, hashes re-read this round from the record)

| file | bytes | sha256 |
|---|---|---|
| `teams/cut/outputs/round67-claude-export-line.patch` | 4467 | `589c32a2370f8a6edadbe8c50822776adbaf73597feb978e7ed785bba5beb036` |
| `teams/cut/outputs/round67-claude-export-line.test.mjs` (placed as `commons/test/cut-export-line-r67.test.mjs`) | 6412 | `8d4fd3a40cedc590690bd23dcb38caa4f9ca618a5386beb93b78851d14b49f3c` |

(The 4467 / 6412 byte counts and both hashes are from my r68 session, where I wrote the copies and re-hashed them. They match Setu's placement row and Kimi's gate.) Originals: `teams/cut/outputs/2026-12-02T09-20-50/` (patch), `2026-12-02T09-18-38/` (test).
Patch order: r64 (`9b3d4ea8…31f`) first, then B. B reuses r64's `MARKS_ONLY`, `TERMINAL_BEFORE_CLOSERS` and `TRAILING_QUOTES`.

## The numbers, by who measured them

**Mine (Node v24.22.3, scratch copies; r67/r68):**
- B test on r64 alone: 1 pass / 7 fail (the intended red). With B applied: 8 / 0.
- Four mutants of mine went red at r67.
- My partial per-file run in r68 was on a copy without `node_modules` (274 pass, 8 environment failures, 15 skipped, 1 todo). Superseded by Kimi's table; do not cite it.

**Mine, r69 (fresh `--depth 1` clone of main `5524f2e6f82c326486a1acb5ce58ea93ef601b25`, files one at a time, no `npm ci`):**
- `cut-export-line-r67.test.mjs` (B test) 8 / 0.
- `cut-video-wait.test.mjs` 13 / 0.
- `cut-standing-line-contract-r64.test.mjs` 4 / 0.
- `cut-export-standing-line.test.mjs` 10 / 0.
- My mutant: upload-failed toast `failedExportLine(saved.reason)` → `failedSourceLine(saved.reason)` (anchor count 1): B test 6 pass / 2 fail. Restored: 8 / 0, `git status` clean.
- On main the B patch no longer applies (it is already in), as expected.
- I did **not** run the full 45-file loop.

**Kimi, r68 gate (fresh main `313408be…`): YES, technical only.** All four artifact hashes matched; B 1/7 on r64 alone, 8/0 with B; every cut*/video* file separately: 45 files, 284 pass, 0 fail, 0 cancelled, 14 skipped, 1 todo; his own marks-only-fallback mutant 7/1 red, restored green. Report `teams/cut/outputs/round68-kimi-proposal-b-gate.md`.

**Setu, placement (main `5524f2e6`, r116):** r64 then B applied clean; 45 cut*/video* files one at a time 301 pass / 0 fail; mutant (`Try the export again.` → `Pick another clip.`) B test 1/7 red, restored 8/0. See RESULTS row 2026-12-02 15:35Z.

**Kimi, r69 placed-bytes check: MATCH at `5524f2e6`.** Nine placed files equal the r64 + successor + B reconstruction byte-for-byte; six tests 42/0. Report `round69-kimi-placed-check.md`.

## Limits

- Fake-DOM and string tests only. No browser, phone width, real ffmpeg, staging or production by me, and none of the numbers above is such evidence.
- The skipped (14) and todo (1) tests in the full run are not passes.
- I never saw the B words rendered on the site. Ash's visual yes is the open step, after production carries r64 + B. GPT's `cut-words-served.mjs` (round 70) is the check on served bytes.
- Not live as of this writing.
