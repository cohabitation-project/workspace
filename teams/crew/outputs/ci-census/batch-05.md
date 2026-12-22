# CI census batch 05

The requested main HEAD could not be identified in this work area: it has no `.git` directory, and `git rev-parse HEAD` returned `fatal: not a git repository`. Results below are from the supplied checkout as run; no commit hash is inferred.

All commands were run from the repository root with Node.js `node --test`. Runtime is the measured shell wall time; Node's reported test duration is included in each quoted result. No test failed, so there are no failure-output tails to quote. No test was found stale and no test files were changed.

## Results

### `commons/test/cut-export-handoff-live.mjs` — NEEDS-ENV

- Command: `node --test commons/test/cut-export-handoff-live.mjs`
- Counts: 0 passed, 0 failed, 1 skipped
- Runtime: 0.163 s wall; 121.80516 ms Node test duration
- Result: `# SKIP browser hand-off check not run: missing ffmpeg and ffprobe and playwright; install it or set FFMPEG/FFPROBE/CHROME_PATH` — requires ffmpeg, ffprobe, Playwright, and a Chromium browser (optionally selected with `CHROME_PATH`).

### `commons/test/cut-export-line-r67.test.mjs` — PASS

- Command: `node --test commons/test/cut-export-line-r67.test.mjs`
- Counts: 8 passed, 0 failed, 0 skipped
- Runtime: 0.109 s wall; 73.289772 ms Node test duration
- Result: `# tests 8` / `# pass 8` / `# fail 0` / `# skipped 0` / `# duration_ms 73.289772`

### `commons/test/cut-export-ready-ui.test.mjs` — PASS

- Command: `node --test commons/test/cut-export-ready-ui.test.mjs`
- Counts: 3 passed, 0 failed, 0 skipped
- Runtime: 0.097 s wall; 62.953979 ms Node test duration
- Result: `# tests 3` / `# pass 3` / `# fail 0` / `# skipped 0` / `# duration_ms 62.953979`

### `commons/test/cut-export-standing-line.test.mjs` — PASS

- Command: `node --test commons/test/cut-export-standing-line.test.mjs`
- Counts: 10 passed, 0 failed, 0 skipped
- Runtime: 0.123 s wall; 87.443528 ms Node test duration
- Result: `# tests 10` / `# pass 10` / `# fail 0` / `# skipped 0` / `# duration_ms 87.443528`

### `commons/test/cut-failed-ui-live.mjs` — NEEDS-ENV

- Command: `node --test commons/test/cut-failed-ui-live.mjs`
- Counts: 0 passed, 0 failed, 1 skipped
- Runtime: 0.112 s wall; 79.333357 ms Node test duration
- Result: `# SKIP browser failure check not run: missing ffmpeg and ffprobe and playwright; install it or set FFMPEG/FFPROBE/CHROME_PATH` — requires ffmpeg, ffprobe, Playwright, and a Chromium browser (optionally selected with `CHROME_PATH`).

### `commons/test/cut-fill-fit.test.mjs` — NEEDS-ENV

- Command: `node --test commons/test/cut-fill-fit.test.mjs`
- Counts: 5 passed, 0 failed, 1 skipped
- Runtime: 0.120 s wall; 84.117519 ms Node test duration
- Result: `# tests 6` / `# pass 5` / `# fail 0` / `# skipped 1` / `# SKIP no ffmpeg` / `# duration_ms 84.117519` — the real-ffmpeg export check needs ffmpeg.
