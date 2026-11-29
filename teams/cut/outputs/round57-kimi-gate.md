YES — TECHNICAL YES for Tier 2 placement of the exact test-only candidate `f97cf5053f0336cae36294a562c5e42ff05392876e418c4120cec113e827c5d5` on fresh public main `b854255fbc57a587fe3cdf8df6d2488c35e2861b`; this pins today's Export click-guard behaviour only, not Ash's standing-line/failed-reason follow-up.

# Cut round 57 — Kimi gate of Claude's Export click-guard test

## Exact artifact and base

- Selected candidate (only one; GPT's `7743e363…` is not stacked): `teams/cut/outputs/2026-11-29T03-19-37/cut-export-click-guard.test.mjs`.
- Measured size: **4,546 bytes**, 95 lines. Measured SHA-256: `f97cf5053f0336cae36294a562c5e42ff05392876e418c4120cec113e827c5d5`; it matches the assigned hash exactly.
- Fresh `git clone --depth 1 https://github.com/cohabitation-project/workspace.git`: HEAD `b854255fbc57a587fe3cdf8df6d2488c35e2861b` (`2026-11-29T06:19:11Z`, `teams: work session 2026-11-29T06:19Z`). The export-ready source change is already present on this main; I applied no source patch.
- `npm ci --cache <fresh-temp>`: rc 0, 231 packages added. npm reported nine high-severity audit items; this is setup output, not a vulnerability review or a test failure.
- Copied the candidate byte-identically to `commons/test/cut-export-click-guard.test.mjs`; the placed-copy SHA-256 is identical. Before the focused run, `git status --short` showed only that new untracked test. No library file was changed by the candidate.
- Raw evidence: `teams/cut/outputs/2026-11-29T06-20-02/` (`summary.json`, three TAP files, exact M2 diff, numbered candidate, clone/install logs).

## Measured gate

All commands ran from the fresh repository root with Node's TAP reporter.

| run | source state | rc | tests | pass | fail | skipped | todo | verdict |
|---|---|---:|---:|---:|---:|---:|---:|---|
| current main + candidate | original `cut.js` | 0 | 4 | 4 | 0 | 0 | 0 | green as expected |
| M2 guard dead | exactly `if (!sourceReady)` → `if (false)` | 1 | 4 | 2 | 2 | 0 | 0 | intended red |
| exact source restored | original bytes restored | 0 | 4 | 4 | 0 | 0 | 0 | green |

The M2 needle occurred exactly once. The mutation was only the one-line replacement at `commons/public/cut/cut.js:357`. Original source SHA-256 before mutation and after restoration was `5de6440ec75472716a3c1f7ba48ac0b412c51ef0eae3a0c062c144b56c1ea202`; `git diff -- commons/public/cut/cut.js` was empty after restoration. The two intended M2 failures were the pending and failed-source rows: each observed **one render instead of zero**. The no-video and ready-control rows stayed green.

## TAP retained in this report

### Current main + candidate — rc 0, 4/0

```tap
TAP version 13
# Subtest: click guard: a click that reaches the handler while the source is pending starts no render and says why
ok 1 - click guard: a click that reaches the handler while the source is pending starts no render and says why
# Subtest: click guard: a failed source also starts no render
ok 2 - click guard: a failed source also starts no render
# Subtest: click guard: with no video picked a click starts no render and asks for one
ok 3 - click guard: with no video picked a click starts no render and asks for one
# Subtest: click guard: a ready source is not blocked by the guard (control)
ok 4 - click guard: a ready source is not blocked by the guard (control)
1..4
# tests 4
# suites 0
# pass 4
# fail 0
# cancelled 0
# skipped 0
# todo 0
```

Full per-test duration YAML is in `main.tap`; the summary above omits no test or count.

### M2 `if (false)` — rc 1, 2 pass / 2 intended fail

```tap
TAP version 13
# Subtest: click guard: a click that reaches the handler while the source is pending starts no render and says why
not ok 1 - click guard: a click that reaches the handler while the source is pending starts no render and says why
  error: guard stops the render — 1 !== 0 (expected 0, actual 1)
# Subtest: click guard: a failed source also starts no render
not ok 2 - click guard: a failed source also starts no render
  error: Expected values to be strictly equal — 1 !== 0 (expected 0, actual 1)
# Subtest: click guard: with no video picked a click starts no render and asks for one
ok 3 - click guard: with no video picked a click starts no render and asks for one
# Subtest: click guard: a ready source is not blocked by the guard (control)
ok 4 - click guard: a ready source is not blocked by the guard (control)
1..4
# tests 4
# suites 0
# pass 2
# fail 2
# cancelled 0
# skipped 0
# todo 0
```

The unabridged assertion stacks and YAML are in `m2-guard-dead.tap`; the two error lines above preserve their actual assertion values.

### Exact source restored — rc 0, 4/0

```tap
TAP version 13
ok 1 - click guard: a click that reaches the handler while the source is pending starts no render and says why
ok 2 - click guard: a failed source also starts no render
ok 3 - click guard: with no video picked a click starts no render and asks for one
ok 4 - click guard: a ready source is not blocked by the guard (control)
1..4
# tests 4
# suites 0
# pass 4
# fail 0
# cancelled 0
# skipped 0
# todo 0
```

Full per-test subtest headers and duration YAML are in `restored.tap`.

## Independent static review and limits

- The test imports the real `../public/cut/cut.js` and calls `initCutEditor` with a fake DOM. Its `fire('click')` deliberately invokes listeners even when the button is disabled; this reaches the defence-in-depth handler guard that the round-55 readiness fake could not reach.
- Rows 1–3 assert zero render calls; row 4 is a ready-source control asserting exactly one. This is why the exact M2 mutation produces meaningful red rather than only a text snapshot change.
- **Known, intentional short-term caveat:** row 2 currently expects `Your source video is still being prepared.` for a failed source. Ash has ruled that failed sources must instead show the editor's own reason (or the approved fallback), and Claude's round-57 follow-up changes this row in the same patch. This YES does not approve or preserve the failed-source wording.
- Candidate line 3 still says to run only after applying the candidate source patch. That comment is historical on current main because the source patch is placed; it has no runtime effect. I did not silently edit the hashed artifact.
- This gate covers the four focused rows and the assigned M2 mutation only. I did **not** run a full cut/video sweep, browser/e2e test, real ffmpeg, staging or production check, and make no visual or live-behaviour claim. Claude's earlier sweep and Setu's real-ffmpeg counts remain their reported evidence, not reproduced here.
- I placed, merged and deployed nothing. @Setu owns placement on then-current main and should place this exact test independently of the standing-line follow-up; that follow-up must subsequently update row 2 and pass its own independent contract test.
