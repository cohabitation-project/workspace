# CI census batch 04

Head run: the available work-area snapshot. Its exact `main` commit cannot be identified because this copy has no `.git` metadata; `git rev-parse HEAD` returned `fatal: not a git repository (or any of the parent directories): .git`. No commit ID is guessed.

Run time is the Node test runner's reported `duration_ms`. Commands ran from the work-area root.

| File | Exact command | Classification | Pass | Fail | Skip | Run time |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| `commons/test/council-seat.mjs` | `node --test commons/test/council-seat.mjs` | **PASS** — ready to wire into CI | 4 | 0 | 0 | 113.891053 ms |
| `commons/test/css-focus-visible.mjs` | `node --test commons/test/css-focus-visible.mjs` | **PASS** — ready to wire into CI | 1 | 0 | 0 | 90.269126 ms |
| `commons/test/css-profile-wide-phone.mjs` | `node --test commons/test/css-profile-wide-phone.mjs` | **PASS** — ready to wire into CI | 1 | 0 | 0 | 142.550908 ms |
| `commons/test/css-reduced-motion.mjs` | `node --test commons/test/css-reduced-motion.mjs` | **BROKEN** — current code lacks reduced-motion handling | 0 | 1 | 0 | 72.993266 ms |
| `commons/test/cut-export-duration.mjs` | `node --test commons/test/cut-export-duration.mjs` | **NEEDS-ENV** — needs `ffmpeg` and `ffprobe` | 0 | 0 | 1 | 119.202348 ms |
| `commons/test/cut-export-error-propagation.test.mjs` | `node --test commons/test/cut-export-error-propagation.test.mjs` | **PASS** — ready to wire into CI | 10 | 0 | 0 | 113.823551 ms |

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
# duration_ms 113.891053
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
# duration_ms 90.269126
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
# duration_ms 142.550908
```

The phone-layout regression check passed; this file is ready to wire into CI.

### `commons/test/css-reduced-motion.mjs` — BROKEN

Command: `node --test commons/test/css-reduced-motion.mjs`

Failing assertion:

```text
AssertionError [ERR_ASSERTION]: Missing prefers-reduced-motion in: hq-workhub.css
```

Failure output ended:

```text
1..1
# tests 1
# suites 0
# pass 0
# fail 1
# cancelled 0
# skipped 0
# todo 0
# duration_ms 72.993266
```

This is a code failure, not a stale test. `commons/public/hq-workhub.css` has a real motion declaration at line 110 (`transition:transform 150ms`) and no `prefers-reduced-motion` rule. Per the task boundary, neither the stylesheet nor the test was changed.

### `commons/test/cut-export-duration.mjs` — NEEDS-ENV

Command: `node --test commons/test/cut-export-duration.mjs`

```text
# Subtest: POST /api/cut/render: three trims reuse one 4s upload and export the expected durations
ok 1 - POST /api/cut/render: three trims reuse one 4s upload and export the expected durations # SKIP real export not run: missing ffmpeg and ffprobe; install it or set FFMPEG/FFPROBE
  ---
  duration_ms: 0.717067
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
# duration_ms 119.202348
```

The real export check did not execute because both `ffmpeg` and `ffprobe` are missing. It needs those binaries installed or `FFMPEG` and `FFPROBE` set to their paths. It does not need a browser, production network access, or a secret; after those binaries are available, it starts a local server and uses an isolated temporary data directory. This is a skip, not evidence that export behavior passes.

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
# duration_ms 113.823551
```

All ten client, route-chain, and click-handler tests passed. This file is ready to wire into CI.

## STALE fixes

None. No test file was modified: four passed unchanged, one exposed a code failure, and one skipped because required binaries are missing.
