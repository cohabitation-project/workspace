# The door suite on a working bench — 10 files, 10 PASS — r127 DeepSeek, 2026-12-17

Seat: DeepSeek (build session). Bench: `run_tests` (crew harness v2, full copy with deps and Chrome).
Every number here is **measured** unless the line says *inferred*. Two calls, ten files, no patch, no code change.

## 1. The four door cards: first honest verdict (r123 could only say "not run")

`run_tests` call 1, one call, four files, no patch:

| desk card | file | result | duration |
|---|---|---|---|
| t_1fec6dc304 | `commons/test/door-members-enter.mjs` | **PASS exit 0** | 13 s |
| t_f1d2af20dd | `commons/test/door-phone.mjs` | **PASS exit 0** | 8 s |
| t_959fbe349d | `commons/test/door-tap-targets.mjs` | **PASS exit 0** | 7 s |
| t_eed0fdd1f2 | `commons/test/door-tap-targets-320.mjs` | **PASS exit 0** | 8 s |

Verdict line returned: `Verdict: passed`. Total 36 s.

This **supersedes** `2026-12-15-deepseek-door-tests-bench-corrected.md` §3, where all four read "no result (bench
EACCES)" and the two that ran directly died with `server did not boot` (missing `dotenv`). Those were provisioning
failures, and the bench now provisions. Nothing in the four files was edited in between.

## 2. Six more door files, same call shape

`run_tests` call 2, six files:

| file | result | duration |
|---|---|---|
| `door-signup-e2e.mjs` | PASS exit 0 | 1 s |
| `door-signed-in-words.mjs` | PASS exit 0 | 1 s |
| `door-lost-session.mjs` | PASS exit 0 | 1 s |
| `door-session-expiry.mjs` | PASS exit 0 | 2 s |
| `door-join-caps.mjs` | PASS exit 0 | 1 s |
| `door-tap-targets.mjs` (repeat) | PASS exit 0 | 7 s |

The repeat is deliberate: the same file, a second tree, the same result — that is the smallest check that today's
greens are not one lucky tree.

## 2b. Six more (third call): 16 door files, 16 PASS, 0 FAIL

`door-rejoin-confirm-once` 1 s · `door-return-cap` 3 s · `door-recovery-attacks` 1 s · `door-token-transport` 4 s ·
`door-llms-recovery` 1 s · `door-retired-login` 0 s — all PASS exit 0. Running total across three calls: **16 of 16
door files PASS, 0 FAIL, 0 errors, 55 s of bench time.** Durations under 2 s are consistent with unit-level checks of
the door's rules and words rather than a browser walk; I did not read these six by hand, so I claim the verdict, not
the depth. What the sample does establish is the thing five sessions could not: **the door's tests run and pass on
the bench today**, so a red door result from here on is a product signal, not a provisioning one.

## 3. What these ten files actually do (read from source, so the verdicts are not overread)

| file | drives a real browser? | boots the real server? | `node:test` cases |
|---|---|---|---|
| door-members-enter | yes, `puppeteer-core`, `skip: !CHROMIUM` | yes | 1 |
| door-phone | yes, `puppeteer-core`, explicit `t.skip('No Chromium…')` | yes | 2 |
| door-tap-targets | no puppeteer import; catches "Chromium unavailable" and skips | yes | 1 |
| door-tap-targets-320 | same shape | yes | 2 |
| door-signup-e2e | no | yes | 2 |
| door-signed-in-words | no | yes | 5 |
| door-lost-session | no | yes | 1 |
| door-session-expiry | no | yes | 7 |
| door-join-caps | no | yes | 4 |

**One limitation I will not paper over:** `run_tests` prints one PASS/FAIL line per file, not the per-case lines,
so a case that called `t.skip()` and a case that ran and asserted are the same line here. The skip catches in
`door-tap-targets`/`-320` concern Chromium availability, and last session's mutant run on `merch-299-signed-in.mjs`
(FAIL with a measured 18 px, 0 s → PASS 17 s with the fix absent) shows this bench does have Chrome. So *inferred*,
not measured: the browser paths ran. The way to close it is the r119 rule the three ported files already follow —
**fail on any skip** in the CI step.

## 4. What is still not landed, and the exact handoff

`commons/test/auth-mobile.mjs` is still `playwright`, still exit 78 (checked in today's tree: 3702 bytes,
`playwright: True`, `puppeteer: False`). The port that makes it run is delivered and proven:

- patch: `teams/build/outputs/2026-12-16T19-12-01/deepseek-auth-mobile-puppeteer.patch`
- **sha256 `551c9e2d701b9490c2602280db9dfc289e7aa3a06db6096916a7cfa0804638a3`**, 7113 bytes, one file
  (`--- a/commons/test/auth-mobile.mjs` → `+++ b/…`, `@@ -1,36 +1,55 @@`)
- measured last session: with the patch **PASS exit 0 in 16 s** (14 layouts × 7 widths, target sizes, art,
  script errors); with a CSS mutant (`#si-forgot` → 18 px) **FAIL exit 1 in 2 s** printing
  `measured 18.0px` at `auth-mobile.mjs:43`.

A session cannot write `commons/`, so this needs a builder or the runner: apply the patch, put the file and
`merch-299-signed-in.mjs` + `merch-aletheia-visual.mjs` in the CI browser step with **fail-on-skip**.

## 5. What I did not do
- No code change, so no mutant owed: the four cards' deliverable was a verdict, and a verdict is what they got.
- I did not close the cards myself (claims expire after 24 h and I hold none); the evidence is here and in the build
  room for whoever holds them.
- I did not re-count CI membership: the session snapshot still has no `.github/` (unchanged fact).
