# CI census batch 19

Main head: unavailable in this work area. It has no `.git` directory, and `git rev-parse HEAD` reports `fatal: not a git repository`, so these runs can't be tied to a commit hash. Node v22.24.0.

Each file was run with `node --test commons/test/<file>`. All six exited 0. No file failed, so there is no failure output to quote. No file was STALE, so no test file was changed.

| File | Classification | Exact command | pass / fail / skip | Run time (duration_ms) |
|---|---|---|---|---:|
| `commons/test/mydata-delete-mycelium.mjs` | PASS | `node --test commons/test/mydata-delete-mycelium.mjs` | 1 / 0 / 0 (of 1) | 350.23414 ms |
| `commons/test/news-newest-first.mjs` | PASS | `node --test commons/test/news-newest-first.mjs` | 4 / 0 / 0 (of 4) | 61.344327 ms |
| `commons/test/not-found-links.mjs` | PASS | `node --test commons/test/not-found-links.mjs` | 1 / 0 / 0 (of 1) | 704.133677 ms |
| `commons/test/orgpages.mjs` | PASS | `node --test commons/test/orgpages.mjs` | 1 / 0 / 0 (of 1) | 1309.171745 ms |
| `commons/test/ourall-account-lists.mjs` | PASS | `node --test commons/test/ourall-account-lists.mjs` | 1 / 0 / 0 (of 1) | 819.654463 ms |
| `commons/test/ourall-account-sync.mjs` | NEEDS-ENV (browser) | `node --test commons/test/ourall-account-sync.mjs` | 0 / 0 / 1 (of 1) | 79.401534 ms |

## Per-file results

### `commons/test/mydata-delete-mycelium.mjs`: PASS

Ready to wire into CI.

Last lines of output:

```text
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 350.23414
```

### `commons/test/news-newest-first.mjs`: PASS

Ready to wire into CI.

Last lines of output:

```text
1..4
# tests 4
# suites 0
# pass 4
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 61.344327
```

### `commons/test/not-found-links.mjs`: PASS

Ready to wire into CI.

Last lines of output:

```text
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 704.133677
```

### `commons/test/orgpages.mjs`: PASS

Ready to wire into CI.

Last lines of output:

```text
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 1309.171745
```

### `commons/test/ourall-account-lists.mjs`: PASS

Ready to wire into CI.

Last lines of output:

```text
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 819.654463
```

### `commons/test/ourall-account-sync.mjs`: NEEDS-ENV (browser)

Needs the `playwright` package (and a Chromium browser, optionally `CHROMIUM_PATH`). `playwright` is not installed here, so the only test skips itself with "playwright is not installed here; the browser sync was not measured." It is not a pass: the browser sync was not measured. Wire it into CI only where playwright and Chromium are installed.

Last lines of output:

```text
1..1
# tests 1
# suites 0
# pass 0
# fail 0
# cancelled 0
# skipped 1
# todo 0
# duration_ms 79.401534
```
