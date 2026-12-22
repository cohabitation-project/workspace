# CI census batch 06

The requested main HEAD could not be identified in this work area: it has no `.git` directory, and `git rev-parse HEAD` returned `fatal: not a git repository`. Results below are from the supplied checkout as run; no commit hash is inferred.

All commands were run from the repository root using Node's test runner, with shell wall time measured by `/usr/bin/time -p`. No test failed and no test was stale, so no test files were changed and there are no failure-output tails to quote.

## Results

### `commons/test/cut-free-songs.test.mjs` — PASS

- Command: `node --test commons/test/cut-free-songs.test.mjs` (timed as `/usr/bin/time -p node --test commons/test/cut-free-songs.test.mjs`)
- Counts: 5 passed, 0 failed, 0 skipped
- Runtime: 0.33 s wall; 311.35423 ms Node test duration
- Quoted result:

```text
# tests 5
# pass 5
# fail 0
# skipped 0
# duration_ms 311.35423
real 0.33
```

### `commons/test/cut-handoff.test.mjs` — PASS

- Command: `node --test commons/test/cut-handoff.test.mjs` (timed as `/usr/bin/time -p node --test commons/test/cut-handoff.test.mjs`)
- Counts: 8 passed, 0 failed, 0 skipped
- Runtime: 0.08 s wall; 51.21329 ms Node test duration
- Quoted result:

```text
# tests 8
# pass 8
# fail 0
# skipped 0
# duration_ms 51.21329
real 0.08
```

### `commons/test/cut-model.mjs` — PASS

- Command: `node --test commons/test/cut-model.mjs` (timed as `/usr/bin/time -p node --test commons/test/cut-model.mjs`)
- Counts: 17 passed, 0 failed, 0 skipped
- Runtime: 0.08 s wall; 58.482181 ms Node test duration
- Quoted result:

```text
# tests 17
# pass 17
# fail 0
# skipped 0
# duration_ms 58.482181
real 0.08
```

### `commons/test/cut-music-list.test.mjs` — PASS

- Command: `node --test commons/test/cut-music-list.test.mjs` (timed as `/usr/bin/time -p node --test commons/test/cut-music-list.test.mjs`)
- Counts: 2 passed, 0 failed, 0 skipped
- Runtime: 1.08 s wall; 1053.49516 ms Node test duration
- Quoted result:

```text
# tests 2
# pass 2
# fail 0
# skipped 0
# duration_ms 1053.49516
real 1.08
```

### `commons/test/cut-phone-overflow.mjs` — NEEDS-ENV

- Command: `node --test commons/test/cut-phone-overflow.mjs` (timed as `/usr/bin/time -p node --test commons/test/cut-phone-overflow.mjs`)
- Counts: 1 passed, 0 failed, 0 skipped
- Runtime: 5.09 s wall; 5061.933893 ms Node test duration
- Environment: requires an installed Chromium/Chrome browser (or `CHROME_PATH`/`CHROMIUM_PATH`). The supplied environment had one, so the browser measurement ran and passed; without one, the test explicitly skips.
- Quoted result:

```text
# page=/cut/ status=200 content-type="text/html; charset=UTF-8" viewport=390x844 document=390 body=390
# WIDEST /cut/: {"selector":"body","width":390,"left":0,"right":390,"scrollWidth":390}
# tests 1
# pass 1
# fail 0
# skipped 0
# duration_ms 5061.933893
real 5.09
```

### `commons/test/cut-render-edit.test.mjs` — NEEDS-ENV

- Command: `node --test commons/test/cut-render-edit.test.mjs` (timed as `/usr/bin/time -p node --test commons/test/cut-render-edit.test.mjs`)
- Counts: 6 passed, 0 failed, 2 skipped
- Runtime: 0.11 s wall; 82.218215 ms Node test duration
- Environment: the two real rendering tests require ffmpeg. All six mocked/unit tests passed; both ffmpeg tests skipped because ffmpeg is unavailable in the supplied environment.
- Quoted result:

```text
ok 7 - real ffmpeg: a clip with audio plus a music element renders 1.0 s with a video and an audio stream # SKIP ffmpeg not available
ok 8 - real ffmpeg: a 2 s testsrc clip trimmed to 1 s renders a 1.0 +/- 0.1 s file # SKIP ffmpeg not available
# tests 8
# pass 6
# fail 0
# skipped 2
# duration_ms 82.218215
real 0.11
```
