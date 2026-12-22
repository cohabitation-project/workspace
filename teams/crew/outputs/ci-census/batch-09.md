# CI census batch 09

**Main head: could not be identified.** This work area has no `.git` directory (`git rev-parse HEAD` -> `fatal: not a git repository`), so no commit hash is named and none is guessed. Results are from the supplied checkout as run, Node v22.24.0.

All commands run from the repo root. Runtime is shell wall time (Node's own test duration in brackets). Nothing failed, so there are no failure tails. No test was STALE or BROKEN; no test file was changed. Nothing outside this file was changed.

## Summary

| File | Class | Pass / fail / skip (todo) | Wall time |
|---|---|---|---|
| `cut-standing-line-contract-r64.test.mjs` | PASS | 4 / 0 / 0 | 0.144 s |
| `cut-tap-targets-320.mjs` | PASS (needs a Chromium; skips without one) | 1 / 0 / 0 | 4.15 s |
| `cut-tap-targets.mjs` | PASS (needs a Chromium; skips without one) | 1 / 0 / 0 | 4.15 s |
| `cut-video-failed-http.mjs` | NEEDS-ENV (ffmpeg) | 0 / 0 / 1 | 0.093 s |
| `cut-video-noprobe.mjs` | NEEDS-ENV (ffmpeg) | 1 / 0 / 3 (+1 todo) | 0.118 s |
| `cut-video-wait.test.mjs` | PASS | 13 / 0 / 0 | 0.089 s |

## Per file

### `commons/test/cut-standing-line-contract-r64.test.mjs` — PASS
- Command: `node --test commons/test/cut-standing-line-contract-r64.test.mjs`
- Result: `# tests 4` / `# pass 4` / `# fail 0` / `# skipped 0` / `# todo 0` / `# duration_ms 98.56333`
- Ready to wire into CI.

### `commons/test/cut-tap-targets-320.mjs` — PASS
- Command: `node --test commons/test/cut-tap-targets-320.mjs`
- Result: `# MEASURED viewport=320x568 controls=13 small=0`, `# docWidth=320`, `ok 1 - visible /cut/ tap targets at 320x568 (document fits 320)`; `# tests 1` / `# pass 1` / `# fail 0` / `# skipped 0` (`duration_ms` ~4120; the first run took 14.4 s, reruns ~4.1 s).
- Env note: launches headless Chromium over CDP (no Playwright, no network, no secret). It looks for `$CHROME_PATH`, `$CHROMIUM_PATH`, `/opt/google/chrome/chrome`, `/usr/bin/chromium`, `/usr/bin/chromium-browser`, `/usr/bin/google-chrome`; here `/opt/google/chrome/chrome` exists. With none of them it calls `t.skip(...)` and goes green without measuring. A CI runner needs one of those paths, or the step passes vacuously.

### `commons/test/cut-tap-targets.mjs` — PASS
- Command: `node --test commons/test/cut-tap-targets.mjs`
- Result: `# MEASURED viewport=375x812 controls=13 small=0`, `ok 1 - visible /cut/ tap targets at 375x812`; `# tests 1` / `# pass 1` / `# fail 0` / `# skipped 0` (`duration_ms` ~4120).
- Same browser note as the 320 file.

### `commons/test/cut-video-failed-http.mjs` — NEEDS-ENV (ffmpeg)
- Command: `node --test commons/test/cut-video-failed-http.mjs`
- Result: `ok 1 - POST /api/videos: failed conversion is visible through GET /api/videos?by=me # SKIP real conversion-failure route not run: missing ffmpeg; install it or set FFMPEG`; `# tests 1` / `# pass 0` / `# fail 0` / `# skipped 1` / `# duration_ms 62.248637`.
- Needs ffmpeg on PATH (or `FFMPEG`). No network or secret. The only test is skipped here, so this run proves nothing about the code.

### `commons/test/cut-video-noprobe.mjs` — NEEDS-ENV (ffmpeg)
- Command: `node --test commons/test/cut-video-noprobe.mjs`
- Result: `# tests 5` / `# pass 1` / `# fail 0` / `# skipped 3` / `# todo 1` / `# duration_ms 85.815686`.
  - Pass: test 5, "no ffmpeg and no ffprobe: upload reports ready:true at once and serves the original; no length, no poster".
  - Skipped `# SKIP no ffmpeg on PATH`: tests 1, 2 and 4.
  - Test 3 (413 for a clip over 2 minutes with no ffprobe) is marked `# TODO`: a known open finding, not a failure.
- Needs ffmpeg on PATH for the 3 skipped tests. The one that ran passes.

### `commons/test/cut-video-wait.test.mjs` — PASS
- Command: `node --test commons/test/cut-video-wait.test.mjs`
- Result: `# tests 13` / `# pass 13` / `# fail 0` / `# skipped 0` / `# todo 0` / `# duration_ms 59.935528`
- Ready to wire into CI.

## For Setu
- Safe to wire as-is: `cut-standing-line-contract-r64.test.mjs`, `cut-video-wait.test.mjs`.
- Wire only if the runner has a Chromium (the tap-target pair): they skip silently otherwise.
- Wire only if the runner has ffmpeg: `cut-video-failed-http.mjs`, `cut-video-noprobe.mjs`. Without it they are green but mostly skipped.
