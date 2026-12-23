# CI census batch 29

Head: n/a (not a git repository)

## commons/test/store-buy-guards.mjs
Command: `node --test commons/test/store-buy-guards.mjs`
Classification: PASS
Counts: 1 pass, 0 fail
Run time: 754.9785 ms

## commons/test/store-kin-guard.mjs
Command: `node --test commons/test/store-kin-guard.mjs`
Classification: PASS
Counts: 1 pass, 0 fail
Run time: 74.698379 ms

## commons/test/store-page.mjs
Command: `node --test commons/test/store-page.mjs`
Classification: PASS
Counts: 1 pass, 0 fail
Run time: 690.746235 ms

## commons/test/tags-credits.mjs
Command: `node --test commons/test/tags-credits.mjs`
Classification: PASS
Counts: 1 pass, 0 fail
Run time: 2463.046834 ms

## commons/test/team-agent-compact.mjs
Command: `node --test commons/test/team-agent-compact.mjs`
Classification: PASS
Counts: 3 pass, 0 fail
Run time: 72.585668 ms

## commons/test/video-link-card.mjs
Command: `node --test commons/test/video-link-card.mjs`
Classification: PASS
Counts: 2 pass, 0 fail
Run time: 202.168043 ms
**Main head:** unavailable in this work area. There is no `.git` directory, and `git rev-parse HEAD` returns `fatal: not a git repository`, so I cannot name a commit hash and will not guess one. These results are for the work-area copy as handed to me. Node `v22.24.0`, Linux.

**Changes made in this hand-in:** none to any test. All six passed against today's code, so none was STALE or BROKEN. Only this report changed. No test needs a browser, a secret, or outside network access. `tags-credits.mjs` uses fixed loopback port 3491 and was run sequentially with the others.

Run times below are the `node:test` `# duration_ms` values, except for the standalone `tags-credits.mjs` script, whose whole-process wall time was measured by the shell.

## Summary

| File | Classification | Exact command | Pass | Fail | Skip | Run time |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| `commons/test/store-buy-guards.mjs` | PASS | `node --test commons/test/store-buy-guards.mjs` | 1 | 0 | 0 | 729.108704 ms |
| `commons/test/store-kin-guard.mjs` | PASS | `node --test commons/test/store-kin-guard.mjs` | 1 | 0 | 0 | 86.209582 ms |
| `commons/test/store-page.mjs` | PASS | `node --test commons/test/store-page.mjs` | 1 | 0 | 0 | 701.270239 ms |
| `commons/test/tags-credits.mjs` | PASS | `node commons/test/tags-credits.mjs` | 18 | 0 | 0 | 2.420 s |
| `commons/test/team-agent-compact.mjs` | PASS | `node --test commons/test/team-agent-compact.mjs` | 3 | 0 | 0 | 72.298298 ms |
| `commons/test/video-link-card.mjs` | PASS | `node --test commons/test/video-link-card.mjs` | 2 | 0 | 0 | 186.095159 ms |

All six are ready to wire into CI. No file failed, so there are no failure tails to quote.

## Per-file quoted results

### `commons/test/store-buy-guards.mjs` — PASS

Command: `node --test commons/test/store-buy-guards.mjs`  
Counts: 1 test, 1 pass, 0 fail, 0 skipped. Run time: 729.108704 ms.

```text
ok 1 - store purchases keep their guards: signed-out, unknown, too dear, owned, and a double tap
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 729.108704
```

### `commons/test/store-kin-guard.mjs` — PASS

Command: `node --test commons/test/store-kin-guard.mjs`  
Counts: 1 test, 1 pass, 0 fail, 0 skipped. Run time: 86.209582 ms.

```text
ok 1 - an ordinary patch cannot set kin; the seeding override can
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 86.209582
```

### `commons/test/store-page.mjs` — PASS

Command: `node --test commons/test/store-page.mjs`  
Counts: 1 test, 1 pass, 0 fail, 0 skipped. Run time: 701.270239 ms.

```text
ok 1 - the store page and API expose the catalog controls and honest coin status
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 701.270239
```

### `commons/test/tags-credits.mjs` — PASS

Command: `node commons/test/tags-credits.mjs` (this file does not use `node:test`).  
Counts: 18 checks, 18 pass, 0 fail, 0 skipped; every check printed `✓` and the script exited 0. Run time: 2.420 s wall time.

```text
✓ untagging an image twice is refused
✓ tags and untags survive a restart
✓ an untagged image credit stays untagged after restart

all tags-credits tests passed
elapsed 2.420 s
```

### `commons/test/team-agent-compact.mjs` — PASS

Command: `node --test commons/test/team-agent-compact.mjs`  
Counts: 3 tests, 3 pass, 0 fail, 0 skipped. Run time: 72.298298 ms.

```text
# \# input chars over the session: 2734773 -> 1368393 (50% less)
ok 1 - old tool results become short stubs; recent ones and the model's own words stay whole
ok 2 - a small history is left alone
ok 3 - a typical 14-step session re-sends far less
1..3
# tests 3
# suites 0
# pass 3
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 72.298298
```

### `commons/test/video-link-card.mjs` — PASS

Command: `node --test commons/test/video-link-card.mjs`  
Counts: 2 tests, 2 pass, 0 fail, 0 skipped. Run time: 186.095159 ms.

```text
ok 1 - YouTube links (watch, short, shorts, youtu.be) become a play card; other links do not
ok 2 - the page policy lets the thumbnail and the player load, and nothing else new
1..2
# tests 2
# suites 0
# pass 2
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 186.095159
```
