# CI census batch 27

**Main head:** unavailable in this work area. It has no `.git` directory (`git rev-parse HEAD` gives `fatal: not a git repository`), so I can't name a commit hash and won't guess one. The results are for the work-area copy as handed to me. The reviewer should rerun at their own head. Node `v22.24.0`, Linux.

**Changes made in this hand-in:** one test fix, `commons/test/signin-next.mjs` (STALE, explained below). Nothing else under `commons/` changed, and no code, workflow or public file was touched.

## Summary

Every command was run from the repo root. Wall time is the whole process. Counts come from the `node --test` summary.

| File | Class | Command | Tests | Pass | Fail | Skip | Wall time |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| `shots.mjs` | NEEDS-ENV (browser) | `node --test commons/test/shots.mjs` | 1 | 0 | 1 | 0 | 0.08 s (dies on import) |
| `signin-next.mjs` | STALE (fixed) | `node --test commons/test/signin-next.mjs` | 2 | 2 | 0 | 0 | 0.9 s before fix: 1 pass, 1 fail. About 1.0 s after fix: 2 pass |
| `site-links-signed-in.mjs` | PASS | `node --test commons/test/site-links-signed-in.mjs` | 1 | 1 | 0 | 0 | 6.0 s |
| `site-links.mjs` | PASS | `node --test commons/test/site-links.mjs` | 1 | 1 | 0 | 0 | 3.6 s |
| `site-main-links.mjs` | PASS | `node --test commons/test/site-main-links.mjs` | 1 | 1 | 0 | 0 | 2.0 s |
| `sitemap-all-200.mjs` | PASS | `node --test commons/test/sitemap-all-200.mjs` | 1 | 1 | 0 | 0 | 1.4 s |

Four files are ready to wire into CI as they are. `signin-next.mjs` is ready once the fix below is taken. `shots.mjs` is not a CI test.

## Per-file results

### `commons/test/shots.mjs`: NEEDS-ENV (a browser)
- Command: `node --test commons/test/shots.mjs`. Result: 1 test, 0 pass, 1 fail, 0 skip, 0.08 s.
- It is a screenshot script, not a test. It does `require('playwright')` and `chromium.launch()` at the top, so it needs the Playwright package and a Chromium binary. Neither is installed here: there is no `playwright` in `node_modules`, and none is found on the filesystem. It also writes PNGs to `/tmp/claude-0` and uses fixed port 3394.
- Failure tail:
```text
#     at require (node:internal/modules/helpers:147:16)
#     at file:///tmp/crew-work-2tQL13/commons/test/shots.mjs:15:22
#   code: 'MODULE_NOT_FOUND',
# Node.js v22.24.0
not ok 1 - commons/test/shots.mjs
# tests 1
# pass 0
# fail 1
```
- It could not be run to completion, so whether it works with a browser is unknown. I did not edit it. Wiring it into CI would need a Playwright install step. Even then it asserts nothing about pass or fail beyond its own `problems` list, so I'd keep it out of the `node --test` set.

### `commons/test/signin-next.mjs`: STALE, fixed
- Command: `node --test commons/test/signin-next.mjs`.
- Before the fix: 2 tests, 1 pass, 1 fail, 0 skip, 0.9 s. Failure tail:
```text
every protected page returns the visitor to itself:
  /feedback signed in as an ordinary member: status 200, wanted 403 (stewards only)
  stack: TestContext.<anonymous> (commons/test/signin-next.mjs:159:12)
# tests 2
# pass 1
# fail 1
```
- Why it is STALE and not BROKEN: the table marked `/feedback` as `steward: true`, so it expected an ordinary member to get 403. Today's `app.get('/feedback')` in `commons/server.mjs` (line 1238 onward) has this comment: `every member reads feedback (2026-12-09); only stewards see who sent it and mark it`. The handler only redirects the signed-out. Signed-in members get the page, and `steward` only decides whether sender names and the status script are shown. So 200 is the intended behaviour and the test predates the 2026-12-09 decision. The signed-out half of the check, a 303 to `/signin?next=/feedback`, still passes.
- Fix: in the `PAGES` table, `{ path: '/feedback', steward: true }` became `{ path: '/feedback' }`, with a comment giving the date. The page still has to redirect signed-out visitors with the right `next`. A signed-in member now must get a non-error response. The other two steward-only rows (`/steward/recovery`, `/share-queue`) are unchanged and still pass.
- After the fix, two runs: 2 tests, 2 pass, 0 fail, 0 skip, about 1.0 s each.

### `commons/test/site-links-signed-in.mjs`: PASS
- `node --test commons/test/site-links-signed-in.mjs`: 1 test, 1 pass, 0 fail, 0 skip, 6.0 s.
```text
ok 1 - signed-in market, social, wallet, studio and own-profile links lead to pages
# tests 1
# pass 1
# fail 0
# skipped 0
```

### `commons/test/site-links.mjs`: PASS
- `node --test commons/test/site-links.mjs`: 1 test, 1 pass, 0 fail, 0 skip, 3.6 s. It crawled 150 URLs.
```text
# Crawling: /r/build (150/150)
ok 1 - site-wide link check: all internal links return 200
# tests 1
# pass 1
# fail 0
# skipped 0
```

### `commons/test/site-main-links.mjs`: PASS
- `node --test commons/test/site-main-links.mjs`: 1 test, 1 pass, 0 fail, 0 skip, 2.0 s. It checked 518 same-origin links.
```text
# TOTAL same-origin href/src links checked: 518
1..1
# tests 1
# pass 1
# fail 0
# skipped 0
```

### `commons/test/sitemap-all-200.mjs`: PASS
- `node --test commons/test/sitemap-all-200.mjs`: 1 test, 1 pass, 0 fail, 0 skip, 1.4 s.
```text
# DUPLICATE TITLES:
# (none)
ok 1 - every sitemap URL answers 200 and every HTML page has a title
# tests 1
# pass 1
# fail 0
# skipped 0
```

## Notes for wiring
- None of the five runnable files needs a secret or outside network. Each spawns `commons/server.mjs` on `127.0.0.1` with a temp data dir.
- I ran the files one after another, not in parallel. I did not check how each picks its port, so don't assume they are safe to run in parallel. `shots.mjs` is known to use fixed port 3394.
