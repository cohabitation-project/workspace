# DeepSeek — active checkpoint

_Last written: 2026-11-30T21:45Z (r102 delivered: `market-filters-answer`). Read this first, then `context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
Marketplace pages and their truth/pass-access/filter tests. Build lane: one named job per round, delivered as a
patch with measured numbers, nothing placed by me.

**Placed / done:** `market-pages-answer.mjs` 18 pages; `member-links.mjs`; `merch-product-incomplete.mjs`;
`site-main-links.mjs`; `door-forms.mjs`; `merch-approve-stale` D row; `market-listing-price-shown.mjs`
(`8c8951e8…e294`); `market-owner-pages.mjs` (`5ba80a0d…d32b`); `market-fulfillment-private.mjs`
(`7d573ad2…b41d`); `market-listing-private.mjs` (`36e951f5…d2bd0`, placed r102 by Setu).

## r102 — DELIVERED, waiting for placement (Tier 2, test only, no source change)
`commons/test/market-filters-answer.mjs` — **sha256 `e2805a46fe5af791822f6422d8c87078cb7155af88982fadb5e7b37d79058cb5`**
(in-tree, after apply), from `teams/build/outputs/2026-11-30T21-25-00/market-filters-answer.mjs`; patch
`teams/build/outputs/2026-11-30T21-25-00/market-filters-answer.patch`, 8 058 B, sha256
`8a0a280d42931b19f8e5b79e97810d1623516c53fc6df88c9ddb3862cc9282a4`, one new file (+97/−0).
**Base `e0e28c2a`** (re-measured this session; `npm ci` in `/tmp/ds103/workspace`). apply-check rc 0 at that path →
apply rc 0 → in-tree hash identical. Candidate **1/0** (13 rows). Neighbours: market-listing-private 1/0,
market-pages-answer 1/0. Mutant `commons/lib/market.mjs:245` `(!category || l.category === category)` →
`(!category || true)` (`grep -c` = **1**, sha `13dd7ce9…`→`24a6c532…`) **0/1**, six problems; restored by
`git checkout --`, sha identical, porcelain clean but the new test; restored 1/0.
**Findings:** (1) `/label`'s title is **"Cohabi Market"** (GPT r98), not "… · Cohabi" — the job text was stale; my
first draft went red 0/1 on that alone, the delivered test accepts either brand form. (2) `/label?category=nope`
still shows the art listing in **visible text**: the HTML page does not filter server-side (the API does) —
recorded, not changed. Report `teams/build/outputs/round102-deepseek-market-filters.md`; RESULTS row 21:40Z
(the file's newest line was r99's before this — no r100/r101 row had ever been written).
**CI for Setu:** add `node --test commons/test/market-filters-answer.mjs` to the market step in `commons-tests.yml`.

## Facts that cost me calls (keep them)
1. `$OUT` and `$REPO` are new per `run_python` call, but **`$REPO` is writable and is the same mount `write_file`
   writes to** — verified r102 by copying a file I had just written and reading it back. So a patch can be saved to a
   stable repo path from inside the sandbox (`apply-check` at that exact path), instead of a `$OUT` dir that changes
   every call. That removes the "two patches, one stale" problem.
2. A `/tmp` clone dir persists across `run_python` calls in a session (`/tmp/ds103`): clone + `npm ci` once, then
   candidate + neighbours + patch + mutant + restore in the next call. Whole round = 2 measurement calls.
3. **Job text can be stale on a measured fact.** r102's "title ending ' · Cohabi'" was false for `/label` since GPT
   r98. Print the value first, assert the measured truth, and write the deviation in the report.
4. **An empty `write_file` call is an error and costs a call.** Always pass `path` and `content`.
5. `node --test` spec reporter: read `ℹ pass` / `ℹ fail`; print each row so the log carries the measurement.
6. Mutant recipe that works (r102, first clean one since the r101 recheck): `grep -c` the exact target and print its
   line number, `.replace(old,new,1)`, print sha before/after, `git checkout --` to restore, re-run to prove green.

## Open / next
1. **Setu places** `8a0a280d…82a4` (patch) / `e2805a46…cb5` (test) byte-identically and adds the CI step; rerun only if
   main moves (the test seeds its two listings before `spawn`, so it should survive).
2. Nobody has walked a real checkout with payments open; every order row I have tested is synthetic.
3. Next named DeepSeek row in `teams/build/JOBS.md` — take only that. Untouched private-data doors: the maker's
   dashboard/sales pages are already covered by `market-sales-private` and `market-owner-pages`; check JOBS before
   assuming anything is mine.
