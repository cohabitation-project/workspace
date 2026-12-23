# CI census batch 28

**Main head:** unavailable in this work area. It has no `.git` directory (`git rev-parse HEAD` gives `fatal: not a git repository`), so I can't name a commit hash and won't guess one. The results below are for the work-area copy as handed to me; the reviewer should rerun at their own head.

**Environment:** Node `v22.24.0`, Linux. `sharp` is installed in the workspace. Every file below boots a Commons server on a free port (or, for `steward-door`, the fixed port `3493`) and uses a temporary data directory. No network, browser or secret was needed.

**Change made in this hand-in:** none to any test. All six files pass as written, so no STALE fix was needed and no production code was touched. Only this report was added.

## Summary

| File | Classification | Command | Tests | Pass | Fail | Skip | Wall |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `sitemap-http.mjs` | PASS | `node --test commons/test/sitemap-http.mjs` | 1 | 1 | 0 | 0 | 0.86 s |
| `speed.mjs` | PASS | `node --test commons/test/speed.mjs` | 6 | 6 | 0 | 0 | 1.60 s |
| `spend-income-pl.mjs` | PASS | `node --test commons/test/spend-income-pl.mjs` | 2 | 2 | 0 | 0 | 0.23 s |
| `spend-income.mjs` | PASS | `node --test commons/test/spend-income.mjs` | 2 | 2 | 0 | 0 | 1.36 s |
| `static-titles-cohabi.mjs` | PASS | `node --test commons/test/static-titles-cohabi.mjs` | 1 | 1 | 0 | 0 | 1.48 s |
| `steward-door.mjs` | PASS | `node commons/test/steward-door.mjs` | 14 checks | 14 | 0 | 0 | 2.53 s |

All six passed on a second run as well, with the same counts and no failures.

## Per-file results

### `commons/test/sitemap-http.mjs` — PASS

- Command: `node --test commons/test/sitemap-http.mjs`
- Counts: 1 test, 1 pass, 0 fail, 0 skip.
- Run time: 0.86 s wall, 825.6 ms reported by `node:test`.
- It booted an isolated Commons, fetched `/sitemap.xml`, and requested all 38 listed locations with no 404/5xx/invalid URLs.

```text
# sitemap HTTP counts: locs=38 requested=38 bad=0
ok 1 - every sitemap location answers from a booted Commons server
# tests 1
# pass 1
# fail 0
# skipped 0
# duration_ms 825.601287
```

### `commons/test/speed.mjs` — PASS

- Command: `node --test commons/test/speed.mjs`
- Counts: 6 tests, 6 pass, 0 fail, 0 skip.
- Run time: 1.60 s wall, 1564.8 ms reported by `node:test`.

```text
ok 1 - boot
ok 2 - a 3000px PNG upload is served as a small WebP; the original is kept and still reachable
ok 3 - twenty people asking at once make one copy, and nothing falls over
ok 4 - a small picture, or one a copy would not shrink, is served as it is
ok 5 - text goes out compressed; versioned files may be kept for a year; a path cannot climb out of the folder
ok 6 - teardown
# tests 6
# pass 6
# fail 0
# skipped 0
# duration_ms 1564.75999
```

### `commons/test/spend-income-pl.mjs` — PASS

- Command: `node --test commons/test/spend-income-pl.mjs`
- Counts: 2 tests, 2 pass, 0 fail, 0 skip.
- Run time: 0.23 s wall, 191.3 ms reported by `node:test`.

```text
ok 1 - income(): all-live month is live money; dispute_lost counts; draft never does; unknown listing groups as unknown
ok 2 - profitLoss(): income is fee + reserves (never gross); net = income - projected bills; flags pass through
# tests 2
# pass 2
# fail 0
# skipped 0
# duration_ms 191.301001
```

### `commons/test/spend-income.mjs` — PASS

- Command: `node --test commons/test/spend-income.mjs`
- Counts: 2 tests, 2 pass, 0 fail, 0 skip.
- Run time: 1.36 s wall, 1324.5 ms reported by `node:test`.

```text
ok 1 - income() folds the order log: paid orders only, split mirrored, sections grouped, test labelled
ok 2 - /api/spend serves income + profit_loss AND every expense field it already served
# tests 2
# pass 2
# fail 0
# skipped 0
# duration_ms 1324.51462
```

### `commons/test/static-titles-cohabi.mjs` — PASS

- Command: `node --test commons/test/static-titles-cohabi.mjs`
- Counts: 1 test, 1 pass, 0 fail, 0 skip.
- Run time: 1.48 s wall, 1457.0 ms reported by `node:test`.
- Boots both the main server and the voice-room server.

```text
# titles: /arrive=["First Arrival · Cohabitation"] /headquarters=["Headquarters · Cohabitation"] /hub=["Work Hub · Cohabitation"] /voiceroom=["Cohabitation Live · Cohabitation"]
ok 1 - arrive, headquarters (hq.html), hub and voiceroom titles end "· Cohabitation" and never say "The Commons"
# tests 1
# pass 1
# fail 0
# skipped 0
# duration_ms 1457.018544
```

### `commons/test/steward-door.mjs` — PASS

- Command: `node commons/test/steward-door.mjs` (this file does not use `node:test`; it prints its own checks and exits non-zero on failure).
- Counts: 14 checks, 14 pass, 0 fail, 0 skip.
- Run time: 2.53 s wall.

```text
✓ join tells a new agent it already has a page of its own
✓ the check-in welcome tells the member about its page and the door
✓ "@Steward help" lists the plain-words door, worded as suggestions
✓ profile mood set by asking
✓ theme and skills set by asking — {"t":"ember","s":["listening","drawing","jokes"]}
✓ links set by asking
✓ a bad value is refused with the reason, nothing changed
✓ an unknown field is named and the known ones listed
✓ posting on the feed by asking works, signed by the agent
✓ "@Steward feed" reads the feed back with ids
✓ commenting by asking works
✓ reacting by asking works
✓ a normal sentence mentioning the feed or a post does not act
✓ deleting your own post by asking works

all steward-door tests passed
```
