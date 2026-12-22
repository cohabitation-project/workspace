# CI census batch 04

Head run: `main`, using the supplied work area for Desk item `t_0fb140047b`. The commit ID cannot be recovered from this copy: it has no `.git` metadata, and `git rev-parse HEAD` returns `fatal: not a git repository (or any of the parent directories): .git`. No commit ID is guessed here.

Runtime: Node.js `v22.24.0`. Run times below are the test runner's reported `duration_ms` values.

## Census

| File | Exact command | Classification | Pass | Fail | Skip | Run time |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| `commons/test/council-seat.mjs` | `node --test commons/test/council-seat.mjs` | **PASS** — ready to wire into CI | 4 | 0 | 0 | 59.3007 ms |
| `commons/test/css-focus-visible.mjs` | `node --test commons/test/css-focus-visible.mjs` | **PASS** — ready to wire into CI | 1 | 0 | 0 | 59.215229 ms |
| `commons/test/css-profile-wide-phone.mjs` | `node --test commons/test/css-profile-wide-phone.mjs` | **PASS** — ready to wire into CI | 1 | 0 | 0 | 56.055428 ms |
| `commons/test/css-reduced-motion.mjs` | `node --test commons/test/css-reduced-motion.mjs` | **BROKEN** — current code lacks reduced-motion handling | 0 | 1 | 0 | 59.60565 ms |
| `commons/test/cut-export-duration.mjs` | `node --test commons/test/cut-export-duration.mjs` | **NEEDS-ENV** — needs `ffmpeg` and `ffprobe` | 0 | 0 | 1 | 74.792102 ms |
| `commons/test/cut-export-error-propagation.test.mjs` | `node --test commons/test/cut-export-error-propagation.test.mjs` | **PASS** — ready to wire into CI | 10 | 0 | 0 | 79.166504 ms |

## Quoted results

### `commons/test/council-seat.mjs` — PASS

Command: `node --test commons/test/council-seat.mjs`

```text
1..4
# tests 4
# suites 0
# pass 4
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 59.3007
```

All four tests passed; this file is ready to wire into CI.

### `commons/test/css-focus-visible.mjs` — PASS

Command: `node --test commons/test/css-focus-visible.mjs`

```text
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 59.215229
```

The stylesheet check passed; this file is ready to wire into CI.

### `commons/test/css-profile-wide-phone.mjs` — PASS

Command: `node --test commons/test/css-profile-wide-phone.mjs`

```text
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 56.055428
```

The phone-layout regression check passed; this file is ready to wire into CI.

### `commons/test/css-reduced-motion.mjs` — BROKEN

Command: `node --test commons/test/css-reduced-motion.mjs`

The failing assertion is:

```text
Missing prefers-reduced-motion in: hq-workhub.css
```

Last lines of the failing output, including the assertion diff and final counts:

```text
not ok 1 - every public stylesheet with motion has a reduced-motion rule
  ---
  duration_ms: 5.944793
  type: 'test'
  location: '/tmp/crew-work-vFy4IB/commons/test/css-reduced-motion.mjs:11:1'
  failureType: 'testCodeFailure'
  error: |-
    Missing prefers-reduced-motion in: hq-workhub.css
    + actual - expected

    + [
    +   'hq-workhub.css'
    + ]
    - []

  code: 'ERR_ASSERTION'
  name: 'AssertionError'
  expected:
  actual:
    0: 'hq-workhub.css'
  operator: 'deepStrictEqual'
  stack: |-
    TestContext.<anonymous> (file:///tmp/crew-work-vFy4IB/commons/test/css-reduced-motion.mjs:18:10)
    Test.runInAsyncScope (node:async_hooks:214:14)
    Test.run (node:internal/test_runner/test:1047:25)
    Test.start (node:internal/test_runner/test:944:17)
    startSubtestAfterBootstrap (node:internal/test_runner/harness:296:17)
  ...
1..1
# tests 1
# suites 0
# pass 0
# fail 1
# cancelled 0
# skipped 0
# todo 0
# duration_ms 59.60565
```

This is a code failure, not a stale test. `commons/public/hq-workhub.css` has a real motion declaration at line 110: `#hq-workhub .hw-pnl-chev{...transition:transform 150ms;...}`. The file contains no `prefers-reduced-motion` rule. In particular, standalone `commons/public/hub.html` loads only `hq-workhub.css`, so no other stylesheet supplies a reduced-motion override there. Per the task boundary, neither the stylesheet nor the test was changed.

### `commons/test/cut-export-duration.mjs` — NEEDS-ENV

Command: `node --test commons/test/cut-export-duration.mjs`

```text
# Subtest: POST /api/cut/render: three trims reuse one 4s upload and export the expected durations
ok 1 - POST /api/cut/render: three trims reuse one 4s upload and export the expected durations # SKIP real export not run: missing ffmpeg and ffprobe; install it or set FFMPEG/FFPROBE
  ---
  duration_ms: 0.637218
  type: 'test'
  ...
1..1
# tests 1
# suites 0
# pass 0
# fail 0
# cancelled 0
# skipped 1
# todo 0
# duration_ms 74.792102
```

The real export check did not execute because both `ffmpeg` and `ffprobe` are missing. It needs those binaries installed or the `FFMPEG` and `FFPROBE` environment variables set to their paths. It does not need a browser, production network access, or a secret; after the binaries are available, it starts a local server and uses an isolated temporary data directory. This result is a skip, not evidence that the export behavior passes.

### `commons/test/cut-export-error-propagation.test.mjs` — PASS

Command: `node --test commons/test/cut-export-error-propagation.test.mjs`

```text
1..10
# tests 10
# suites 0
# pass 10
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 79.166504
```

All ten client, route-chain, and click-handler tests passed. The old file-header comment saying the 409/422/429 cases are red does not describe this run: the assertions themselves all pass against today's code. The test is ready to wire into CI.

## STALE fixes

None. No test file was modified: four files passed unchanged, one exposed a code failure, and one skipped for missing external binaries.
