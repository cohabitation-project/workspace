# CI census batch 21

Main head: unavailable in this work area. It has no `.git` directory, and `git rev-parse HEAD` reports `fatal: not a git repository`, so these runs can't be tied to a commit hash. Node v22.24.0.

Each file was run with `node --test commons/test/<file>`. All six exited 0. No file failed, so there is no failure output to quote. No file was STALE, so no test file was changed. The tests start the Commons server on a free local port with a temp data dir (127.0.0.1 only), so none needs the network, a browser or a secret.

| File | Classification | Exact command | pass / fail / skip | Run time (duration_ms) |
|---|---|---|---|---:|
| `commons/test/page-share-meta.mjs` | PASS | `node --test commons/test/page-share-meta.mjs` | 1 / 0 / 0 (of 1) | 710.285262 ms |
| `commons/test/page-titles-signed-in.mjs` | PASS | `node --test commons/test/page-titles-signed-in.mjs` | 1 / 0 / 0 (of 1) | 702.374697 ms |
| `commons/test/page-titles.mjs` | PASS | `node --test commons/test/page-titles.mjs` | 1 / 0 / 0 (of 1) | 1056.162475 ms |
| `commons/test/pages-door-links.mjs` | PASS | `node --test commons/test/pages-door-links.mjs` | 1 / 0 / 0 (of 1) | 1149.615728 ms |
| `commons/test/pages-dynamic-links.mjs` | PASS | `node --test commons/test/pages-dynamic-links.mjs` | 1 / 0 / 0 (of 1) | 1088.855926 ms |
| `commons/test/pages-dynamic-meta.mjs` | PASS | `node --test commons/test/pages-dynamic-meta.mjs` | 1 / 0 / 0 (of 1) | 697.517187 ms |

## Per-file results

### `commons/test/page-share-meta.mjs`: PASS

Ready to wire into CI.

Informational line the test prints by design (it only reports listing gaps, it does not assert on them): `share-meta /label/l/l_08eb6ff6285411: missing og:title (found 0); og:description (found 0)`. Worth a follow-up, but it is not a failure of this test.

Last lines of output:

```text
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
# duration_ms 710.285262
```

### `commons/test/page-titles-signed-in.mjs`: PASS

Ready to wire into CI.

Also already run in CI as plain `node commons/test/page-titles-signed-in.mjs` (same loop in `commons-tests.yml`, line 245).

Last lines of output:

```text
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
# duration_ms 702.374697
```

### `commons/test/page-titles.mjs`: PASS

Ready to wire into CI.

The file is a plain script. Under `node --test` it counts as 1 test (it ends with `# all passing`). `commons-tests.yml` already runs it as `node commons/test/page-titles.mjs` in a loop, so this file is already covered by plain `node`; only the `--test` form is new.

Last lines of output:

```text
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
# duration_ms 1056.162475
```

### `commons/test/pages-door-links.mjs`: PASS

Ready to wire into CI.

Last lines of output:

```text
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
# duration_ms 1149.615728
```

### `commons/test/pages-dynamic-links.mjs`: PASS

Ready to wire into CI.

Last lines of output:

```text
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
# duration_ms 1088.855926
```

### `commons/test/pages-dynamic-meta.mjs`: PASS

Ready to wire into CI.

Last lines of output:

```text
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
# duration_ms 697.517187
```
