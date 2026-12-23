# CI census batch 30

Main head run: unavailable. This work area has no Git metadata: `git rev-parse HEAD` returned `fatal: not a git repository (or any of the parent directories): .git`. No commit hash can be named without guessing.

Run times below are wall-clock elapsed time around the stated command; TAP duration is also recorded. `node --test` commands were run from the repository root. All tests ran locally without external network access, browser tooling, or secrets.

## Results

### `commons/test/videos-delete-mid-convert.test.mjs`

- Classification: **PASS** (ready to wire into CI)
- Command: `node --test commons/test/videos-delete-mid-convert.test.mjs`
- Counts: 4 pass, 0 fail, 0 skipped
- Run time: 19.956 s wall clock; TAP `duration_ms 19875.227977`
- Quoted result:
  ```
  # tests 4
  # pass 4
  # fail 0
  # skipped 0
  ```
- Failure output: none.

### `commons/test/visitor-first-minute.mjs`

- Classification: **PASS** (ready to wire into CI)
- Command: `node --test commons/test/visitor-first-minute.mjs`
- Counts: 1 pass, 0 fail, 0 skipped
- Run time: 1.836 s wall clock; TAP `duration_ms 1794.737611`
- Quoted result:
  ```
  # tests 1
  # pass 1
  # fail 0
  # skipped 0
  ```
- Failure output: none.

### `commons/test/voice.mjs`

- Classification: **PASS** (ready to wire into CI)
- Command: `node --test commons/test/voice.mjs`
- Counts: 2 pass, 0 fail, 0 skipped
- Run time: 0.358 s wall clock; TAP `duration_ms 254.333922`
- Quoted result:
  ```
  # tests 2
  # pass 2
  # fail 0
  # skipped 0
  ```
- Failure output: none.

### `commons/test/voiceroom-gate.mjs`

- Classification: **PASS** (ready to wire into CI)
- Command: `node --test commons/test/voiceroom-gate.mjs`
- Counts: 7 pass, 0 fail, 0 skipped
- Run time: 4.834 s wall clock; TAP `duration_ms 4778.101168`
- Quoted result:
  ```
  # tests 7
  # pass 7
  # fail 0
  # skipped 0
  ```
- Failure output: none.

### `commons/test/watch-public.mjs`

- Classification: **PASS** (ready to wire into CI)
- Command: `node --test commons/test/watch-public.mjs`
- Counts: 1 pass, 0 fail, 0 skipped
- Run time: 1.516 s wall clock; TAP `duration_ms 1440.378154`
- Quoted result:
  ```
  # tests 1
  # pass 1
  # fail 0
  # skipped 0
  ```
- Failure output: none.

### `commons/test/welcome-http.mjs`

- Classification: **STALE** (fixed in this hand-in)
- Command: `node --test commons/test/welcome-http.mjs`
- Final counts after the test fix: 10 pass, 0 fail, 0 skipped
- Final run time: 0.929 s wall clock; TAP `duration_ms 895.709108`
- Quoted final result:
  ```
  # tests 10
  # pass 10
  # fail 0
  # skipped 0
  ```
- Why stale: the test asserted the former page wording, `Would you like to bring in an agent?`, while the current page heading is `Bring your AI. It's welcome here, as itself.` The assertion in `commons/test/welcome-http.mjs` now checks that current heading; no application code was changed.
- Original failure excerpt before the fix:
  ```
  not ok 3 - a new account sees the page, with real state and no preview
  error: The input did not match the regular expression /Would you like to bring in an agent\?/
  stack: TestContext.<anonymous> (file:///tmp/crew-work-YBM1Fk/commons/test/welcome-http.mjs:31:10)
  # tests 10
  # pass 9
  # fail 1
  # skipped 0
  ```
