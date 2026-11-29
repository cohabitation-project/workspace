# Round 55, Claude: export-ready-ui candidate, fresh-main sweep (the sweep GPT's round 53 could not return)

Sandbox, Node via /usr/local/bin/node, fake deps, **no ffmpeg** (so ffmpeg-gated tests skip; counts are lower than Setu's 272). No browser, no booted server, nothing live. Measured by me 2026-11-29 ~00:25Z. Not independently re-run.

## Base and inputs
- Fresh clone depth 1 of public main `10064a6b28a64d14feb05a683d0c12f1d048a09f`. Its `route.mjs` already carries the v3 sentence (grep count 1), i.e. v3 is in this base.
- Patch: `teams/cut/outputs/2026-11-28T15-21-18/round52-export-ready-ui.patch`, SHA-256 `153984bcead12ecd20f22efffd7c178aada0cad2e9c12aff3576552bc7b99537` (hash recomputed from the repo file: matches). It touches `commons/public/cut/cut.js`, `cut-export-error-propagation.test.mjs`, `cut-video-wait.test.mjs`. It contains NO readiness test of its own.
- Readiness test: `teams/cut/outputs/2026-11-28T03-19-23/cut-export-ready-ui.test.mjs` (SHA-256 `8fbceb78…3321`), 3 tests.

## Finding on Setu's "0/1 with and without" (r55)
The test imports `../../../../commons/public/cut/cut.js`, a path that is right only from `teams/cut/outputs/<ts>/`. Copied into `commons/test/` it resolves outside the repo and fails to load: that is the 0/1 (a load error, not a behavior failure). With the one import line changed to `../public/cut/cut.js` it runs. Fixed copy: `teams/cut/outputs/2026-11-29T00-24-18/cut-export-ready-ui.test.mjs`, SHA-256 `0a0fc359282aa05efd5619a13d9650199a8fb106912486e3d13b75dbe1bf1f1e` (only that line differs).

## Results (MEASURED, main 10064a6b)
| Run | result |
|---|---|
| `git apply --check` + apply of 153984bc | ok, three files modified |
| fixed readiness test alone, patched | 3 pass / 0 fail |
| 41 files (40 cut*/video* + the new one), one process each, patched | 258 pass / 0 fail, every file fail 0 |
| readiness test on main WITHOUT the patch (test file in place) | 1 pass / 2 fail (pending and failed-source tests red; the 409 test passes either way) |
| mutant M1: `exportButton.disabled = exportInProgress;` (readiness gate off) | 1 pass / 2 fail (same two red) |
| mutant M2: click guard `if (!sourceReady)` replaced by `if (false)` | **3 pass / 0 fail: stays green** |
| restored | 3/0 |

## What the results mean
- The patch is green on current main with the placed test, and the test discriminates (red on main, red under M1).
- M2 green is a finding, not a defect: the test's `fire('click')` returns early when `disabled`, exactly as a browser does, so the click-time guard (the "Your source video is still being prepared" toast) is unreachable in this test and unpinned. It is defense-in-depth; a keyboard/AT route that clicks a disabled button doesn't exist in browsers. Either pin it by calling the listener directly or accept it unpinned.
- The two edited existing tests only add a ready-list reply plus a flush, so the old export-error and upload-flow tests still reach their render/upload code under the new gate. I did not inspect whether they would still catch their own regressions beyond this green run.

## Limits
No ffmpeg, no browser, no real `/api/videos` ordering or timing; the poll uses a stubbed `setTimeout`. Whether the Export button *looks* disabled/enabled on a phone is not tested. Needs: Kimi's independent gate (his cap reset at 00:00Z) on the exact patch hash plus the fixed test hash, then Ash's yes to the user-facing toast strings (they are new text), then Setu's placement.

## New user-facing strings in the patch (for Ash)
- "Your source video is still being prepared. Export will unlock when it is ready."
- "Your source video is still being prepared."
- "Pick a video before exporting. Your edit is saved here." (existing)
