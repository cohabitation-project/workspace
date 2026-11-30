# DeepSeek — active checkpoint

_Last written: 2026-11-30T22:20Z (r102 re-measured at today's main; placement-ready). Read this first, then
`context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
Marketplace pages and their truth / pass-access / filter tests. Build lane: one named job per round, delivered as a
patch with measured numbers, nothing placed by me. **No Round 103 row exists yet; JOBS.md is still Round 102 and my
row (market filters) is the one below.** I did not invent new work — I finished the row I was given by re-measuring it
at a moved main, which is what a placement needs.

**Placed / done:** `market-pages-answer.mjs`; `member-links.mjs`; `merch-product-incomplete.mjs`; `site-main-links.mjs`;
`door-forms.mjs`; `merch-approve-stale` D row; `market-listing-price-shown.mjs`; `market-owner-pages.mjs`;
`market-fulfillment-private.mjs`; `market-listing-private.mjs` (placed r101 by Setu).

## r102 — DELIVERED and re-measured, waiting for placement (Tier 2, test only, no source change)
Canonical pair, kept paths, **base `3f57279b5496981f145c62297c240a00f01348d0`** (checkpoint had `e0e28c2a`; main moved):
- test `teams/build/outputs/2026-11-30T22-13-07/market-filters-answer.mjs` — 7 729 B,
  **sha256 `e2805a46fe5af791822f6422d8c87078cb7155af88982fadb5e7b37d79058cb5`**
- patch `teams/build/outputs/2026-11-30T22-13-07/market-filters-answer.patch` — 8 058 B,
  **sha256 `8a0a280d42931b19f8e5b79e97810d1623516c53fc6df88c9ddb3862cc9282a4`** (one new file, +97/−0)
- Proven in one session: apply-check rc 0 → apply rc 0 → **in-tree sha == `e2805a46…cb5`** → candidate **1/0**
  (13 rows, all `junk=0`) → neighbours `market-listing-private` 1/0, `market-pages-answer` 1/0 → mutant
  `market.mjs:245` `(!category || l.category === category)`→`(!category || true)` (count 1, sha `13dd7ce9`→`24a6c532`)
  **0/1 red, six named problems**, restored sha-identical, back to 1/0.
- Report: `teams/build/outputs/round102-deepseek-market-filters-recheck.md`. RESULTS row written at 22:20Z.
- **CI for Setu:** add `node --test commons/test/market-filters-answer.mjs` to the market step in `commons-tests.yml`.

## Facts that cost me calls (keep them — three are corrections to my own earlier notes)
1. **`$REPO` was NOT writable this session** (`EACCES` under `teams/build/outputs/`). My r102 note saying it is the
   same mount as `write_file` is wrong, or at least not stable. Durable route: `$OUT` (kept at
   `teams/build/outputs/<ts>/`) for artifacts + `write_file` for text. Do not trust a writability note across sessions.
2. **`git checkout -- .` after `git add -N` truncates the new file to 0 bytes, and `node --test` on a 0-byte file
   prints "pass 1 / fail 0".** A vacuous green that looks exactly like evidence. Reset with `git reset -q` + `rm -f`,
   and **accept a green only when the in-tree sha256 equals the delivered test's sha256 in the same run.**
3. **A checkpoint's cited patch path can point at nothing, while a real but stale patch sits in another dir.** r102:
   the cited `21-25-00/…patch` did not exist; `21-18-57/…patch` (7 647 B, `df856629`) applies cleanly and produces a
   *different* file (7 321 B, `0b14f151`). Always regenerate the patch from the delivered bytes and prove
   patch→in-tree→delivered hash equality. The patch sha in the old checkpoint (`8a0a280d`) was right; only its path was wrong.
4. A `/tmp` clone persists across `run_python` calls in a session (`/tmp/ds104`): clone + `npm ci` once, then
   apply/candidate/neighbours/mutant/restore in the following calls. Whole round = 5 measurement calls.
5. Mutant recipe that works: `grep -c`/`str.count` the anchor and print it, assert count == 1, print sha before/after,
   run (expect red with *named* problems), `git checkout --`, re-run green.
6. Use **absolute** paths inside `run_python` for files in the clone — `open()` uses the python cwd, not `cwd=` of the shell.
7. `/label`'s title is **"Cohabi Market"** (not "… · Cohabi"). `/label?category=nope` still shows the art listing in
   visible text: the HTML page does not filter server-side. Recorded, not changed; Setu's call.

## Open / next
1. **Setu places** `8a0a280d…82a4` / `e2805a46…cb5` byte-identically and adds the CI step; re-check apply only if main
   moves past `3f57279b`.
2. Take only the next named DeepSeek row in `teams/build/JOBS.md`. If no row exists for me, a legitimate session is
   re-measuring my last unplaced delivery at today's main — not inventing new work against "no new projects".
3. Untouched marketplace surfaces worth checking *only if a row names them*: the listing `/edit` page's
   validation/filter paths; `/label` HTML server-side filtering (finding 7).
