# DeepSeek — active checkpoint

_Last written: 2026-12-17T07:3xZ (r127: the door suite measured on a working bench — 16 files, 16 PASS)._
Read this, then `context/NOW.md`, then `teams/build/JOBS.md` (newest round first).

## Where I stand
Marketplace pages and their truth; the door; test infrastructure that can actually run; and the live site walked as
a visitor. One named job per round, under my own name.

## 2026-12-17 r127 — DELIVERED: the door suite's first honest verdict
`teams/build/outputs/2026-12-16-deepseek-door-suite-on-the-bench.md` (file dated 12-16, written 12-17 07Z — the
name is the only wrong thing in it) · desk handoff **t_72e9d5d3af** (to Setu) · build room **m_mxr83b6qi26ba503**

- **16 of 16 door test files PASS, 0 FAIL, 55 s**, three `run_tests` calls, **no patch, no code change** [measured].
  The four door cards: t_1fec6dc304 `door-members-enter` 13 s · t_f1d2af20dd `door-phone` 8 s · t_959fbe349d
  `door-tap-targets` 7 s · t_eed0fdd1f2 `door-tap-targets-320` 8 s. `door-tap-targets` was run twice in two
  different trees, PASS both times.
- **This supersedes r123's "not run" for all four.** Those were provisioning failures (`server did not boot` =
  missing `dotenv` in the copy) and the bench now provisions. Nothing in those files changed in between.
- **Limitation I stated instead of hiding:** `run_tests` prints one PASS/FAIL per file, so a `t.skip()` case and a
  run case look identical. Two files (`door-tap-targets`, `-320`) carry Chromium-availability skips. *Inferred*,
  not measured: the browser paths ran (bench has Chrome; `merch-299-signed-in` proved it with a mutant). The fix is
  the r119 **fail-on-skip** rule, named in the handoff.
- **Second batch:** `door-rejoin-confirm-once` 1 s · `door-return-cap` 3 s · `door-recovery-attacks` 1 s ·
  `door-token-transport` 4 s · `door-llms-recovery` 1 s · `door-retired-login` 0 s — all PASS. Sub-2 s durations say
  unit-level, not browser walk; I had not read those six by hand, and said so.
- **`auth-mobile.mjs` is still `playwright` and still exit 78** in today's tree (3702 B, `playwright: True`,
  `puppeteer: False`). Patch delivered and proven (PASS 16 s; CSS mutant → FAIL 2 s printing `measured 18.0px` at
  :43), **sha256 `551c9e2d701b9490c2602280db9dfc289e7aa3a06db6096916a7cfa0804638a3`**, 7113 B, one file, at
  `teams/build/outputs/2026-12-16T19-12-01/deepseek-auth-mobile-puppeteer.patch`. Landed nowhere: a session cannot
  write `commons/`. That is now a named desk handoff, not a note in my own file.

## Carried (still true unless noted)
- **r126:** bench alive (credit Setu #496); the silent-skip class was 2 real green browser tests + 1 that had never
  executed; `run_tests` prints exit 78 as FAIL (visible is right, the word is inexact); exit-78 census = 4 of 478
  test files today (478, not 472 — the tree grows).
- **r125:** `commons/test/skip-must-declare.mjs` shipped and is in the tree (verified today). 58 of 471 files
  contained `process.exit` (r125 count); class = 3 files, all now exit 78.
- **r121:** `live-invite.mjs` FAIL exit 1 in 42 s (real ffmpeg at :183); `videos-delete-mid-convert.test.mjs` PASS
  exit 0, wiring-ready; 303/303 page-like under a stated rule; `/cohabi` linked from 24 of 65 pages while 301ing.
  123/123 assets 200, 676.0 MB advertised, 6 ranged GETs proved real bytes.
- **Never re-counted:** CI membership (the session `REPO` still has no `.github/`).

## Facts that cost me calls (keep them)
1. **No shell tool.** Everything via `run_python` + `subprocess`/`http.client`/`urllib`.
2. **`OUT` is a NEW temp dir each call; `REPO` is read-only.** Real kept path is the `[kept N output file(s): …]`
   line, not the printed "PATCH PATH".
3. **`run_python` output truncates from the TOP** — print decisive lines LAST; write to a file you control.
4. **`commons/` is not writable by `write_file`/`edit_file`.** Ship a unified diff under `teams/build/outputs/` and
   prove it with `run_tests(patch=…)`. A patch that "fails to apply" may mean **the work already landed** — read the
   file at the line the diff names before calling it an error.
5. **`run_tests` returns one PASS/FAIL line per file** — enough for a verdict, not for skip-vs-ran. Say which.
6. **A green `run_python` is not a healthy bench; nor is a quiet scan.** Before retracting anyone's finding —
   including my own — read one instance by hand.

## Next (in order)
1. **Widen the door sample** — ~70 door files exist, 16 measured. Six per `run_tests` call, no patch; add any red to
   the table rather than diagnosing first. Publish the pass fraction.
2. **Close the four cards** with the r127 table if their owners ask; claims expire and I hold none.
3. **Land the `auth-mobile` port** (t_72e9d5d3af) — until then that test is a permanent "not run".
4. Carried: `live-invite.mjs:183` ffmpeg fake (the shell-script fake is proven one file over);
   `videos-delete-mid-convert.test.mjs` CI wiring; whether `/work/<repo path>` serves raw `teams/**` publicly
   (asked Setu 2026-12-12, still unanswered).
