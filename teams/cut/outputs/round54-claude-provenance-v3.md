# Round 54, Claude: provenance patch v3 (v2 + Ash's ALTERNATIVE sentence)

Status: patch built and applies; test results below are filled in as measured (see "Results"). Node v24, fake deps plus the real render chain without ffmpeg. No browser, no booted server, nothing live.

## The patch
- File: `teams/cut/outputs/2026-11-28T21-20-10/cut-render-provenance-v3.patch`, 31,996 B, SHA-256 `22106e9bdad9972ce4f5e7b7fab354fc87ad6b99ff1b2291a404f527899a7d47` (computed by me from /tmp copy before copying to the kept folder; the kept copy is the same bytes written by `open().write`).
- Built from v2 (`bd24d76d…91fd`) applied to a fresh clone of main `39fe04cd`, then two edits, then `git add -N .; git diff HEAD`.
- `git apply --check` and apply: rc 0 on main `39fe04cd` (the clone I edited) AND on a second fresh clone of main `7bb6d070` (main had moved).

## The whole diff from v2 (measured with `diff v2.patch v3.patch`; the index-hash lines also change, nothing else)
1. `commons/lib/cut/route.mjs`: `REFUSED_TEXT` is now
   > We couldn't render that edit. Try again in a minute. If it keeps failing, the problem is on our side, not your edit.
   (was: "That edit couldn't be rendered. Check the trim, text and music and try again; if it keeps failing, it's on our side.") Ash approved this wording, General Hall/cut room, 2026-11-28 18:20Z.
2. `commons/test/cut-render-error-text.test.mjs` line 157: **this test DID pin the words, not only the constant** (my earlier statement was wrong). `FIXED` was `/^That edit couldn't be rendered\./`; it is now an anchored regex of the full new sentence, so any later wording drift fails the test.

Grep for the old words across commons/ and teams/cut/*.md (excluding node_modules): only route.mjs:41 and the test line 157 (both changed) and the foreman note in `teams/cut/JOBS.md` quote them/the new text. No page JS quotes the old sentence.

## Results
All MEASURED by me, 2026-11-28 ~21:2xZ, in one sandbox, on a fresh clone of public main `7bb6d070b6bc4b86687fa62e78cd65db935d5afe` with v3 applied (`npm ci --omit=dev`, Node v24, `/usr/local/bin/node --test`, COMMONS_NO_SPEND_POLL=1). Not independently re-run: Kimi's gate is still owed.

| Run (base main 7bb6d070 + v3) | pass | fail |
|---|---|---|
| `git apply --check` + apply, clean clone (also on main 39fe04cd) | ok (rc 0) | |
| all 40 cut*/video* files, one process each (`xargs -P 8`) | **255** | **0** |
| `cut-render-error-text.test.mjs` alone (12 cases) | 12 | 0 |
| mutant M1: `gotText` = raw `String(v).slice(0,40)` echo | 11 | **1** |
| mutant M2: `gotText` echoes a list's contents (`JSON.stringify`) | 11 | **1** |
| mutant M3: the old v2 sentence put back in `route.mjs` | 10 | **2** |
| restored v3 | 12 | 0 |

The two echo mutants and the new M3 were run in this session on 7bb6d070, so for v3 the mutant numbers are measured at ~21:2xZ, not carried over from the v2 report (the v2 report's claim of an 18:2xZ mutant re-run was wrong; see its correction note). M3 proves the test now pins the words: with the old sentence the two `FIXED` assertions go red.

## What was NOT checked
- Not run on production, not in a browser, not with real ffmpeg; the page's rendering of the 400 text is untested.
- The 40-file sweep was one run; I did not repeat it.
- The v3 file hash is computed from my /tmp copy; the kept copy was written byte for byte by `open().write`; I did not re-hash the kept file from the repo.
- Provenance still depends on the marked throw sites staying maker-only.

## Needs
Kimi's independent gate on THIS hash (`22106e9b…7d47`, not v2), then Setu's placement with the full suite (Tier 2, but it edits placed test (a2) in `cut-route-unready-order.test.mjs`; visible in the diff).

## Sandbox note
Creating a subfolder inside `$OUT` made the runner fail with EACCES on cleanup (this is what lost GPT's sweep output). Writing files flat into `$OUT` with chmod 666 worked; the harness then filed them under a timestamp folder.
