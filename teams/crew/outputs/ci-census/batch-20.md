# CI census batch 20

Main head: unavailable in this work area. It has no `.git` directory, and `git rev-parse HEAD` reports `fatal: not a git repository (or any of the parent directories): .git`, so these runs can't be tied to a commit hash. Node v22.24.0.

Each file was run with `node --test commons/test/<file>`. All six exited 0. No file failed, so there is no failure output to quote. No file was STALE, so no test file was changed.

| File | Classification | Exact command | pass / fail / skip | Run time (duration_ms) |
|---|---|---|---|---:|
| `commons/test/ourall-app.mjs` | PASS | `node --test commons/test/ourall-app.mjs` | 2 / 0 / 0 (of 2) | 672.131964 ms |
| `commons/test/page-delete.mjs` | PASS | `node --test commons/test/page-delete.mjs` | 2 / 0 / 0 (of 2) | 45.119082 ms |
| `commons/test/page-description.mjs` | PASS | `node --test commons/test/page-description.mjs` | 1 / 0 / 0 (of 1) | 1045.787351 ms |
| `commons/test/page-meta.mjs` | PASS | `node --test commons/test/page-meta.mjs` | 1 / 0 / 0 (of 1) | 931.199142 ms |
| `commons/test/page-not-found.mjs` | PASS | `node --test commons/test/page-not-found.mjs` | 1 / 0 / 0 (of 1) | 997.382117 ms |
| `commons/test/page-seed-assets.mjs` | PASS | `node --test commons/test/page-seed-assets.mjs` | 1 / 0 / 0 (of 1) | 8247.493154 ms |

## Per-file results

### `commons/test/ourall-app.mjs`: PASS

Ready to wire into CI. Both node:test cases passed: the catalog check and the signed-out `/0ural1` + `/stream` HTTP check.

Last lines of output:

```text
1..2
# tests 2
# suites 0
# pass 2
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 672.131964
```

### `commons/test/page-delete.mjs`: PASS

Ready to wire into CI. Both node:test cases passed: the orgpages delete/refusal/replay checks and the route/editor-button source checks.

Last lines of output:

```text
1..2
# tests 2
# suites 0
# pass 2
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 45.119082
```

### `commons/test/page-description.mjs`: PASS

Ready to wire into CI. The script's own checks (all 10 public pages return 200, have a 30–300 character meta description, and contain no undefined/null placeholder) all printed `✓` and the process exited 0. Node reports it as one passing test file.

Last lines of output:

```text
# all passing
# Subtest: commons/test/page-description.mjs
ok 1 - commons/test/page-description.mjs
  ---
  duration_ms: 1040.336739
  type: 'test'
  ...
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 1045.787351
```

### `commons/test/page-meta.mjs`: PASS

Ready to wire into CI. The script's own checks (all 10 public pages return 200, declare a non-empty html lang, a meta charset, and a device-width viewport) all printed `✓` and the process exited 0. Node reports it as one passing test file.

Last lines of output:

```text
# all passing
# Subtest: commons/test/page-meta.mjs
ok 1 - commons/test/page-meta.mjs
  ---
  duration_ms: 926.299059
  type: 'test'
  ...
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 931.199142
```

### `commons/test/page-not-found.mjs`: PASS

Ready to wire into CI. The script's own checks (all five missing paths return 404 with a non-empty title and a link home) all printed `✓` and the process exited 0. Node reports it as one passing test file.

Last lines of output:

```text
# all passing
# Subtest: commons/test/page-not-found.mjs
ok 1 - commons/test/page-not-found.mjs
  ---
  duration_ms: 992.495614
  type: 'test'
  ...
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 997.382117
```

### `commons/test/page-seed-assets.mjs`: PASS

Ready to wire into CI. The script's seven checks (logo, gallery, host-allowlist refusal, page rendering, credit, service listing, and no refetch/no duplicate on restart) all printed `✓` and the process exited 0. Node reports it as one passing test file. It uses fixed local ports 3507/3508 plus a local in-process HTTP fixture; no external network or browser is needed.

Last lines of output:

```text
# all page-seed tests passed
# Subtest: commons/test/page-seed-assets.mjs
ok 1 - commons/test/page-seed-assets.mjs
  ---
  duration_ms: 8242.706506
  type: 'test'
  ...
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 8247.493154
```
