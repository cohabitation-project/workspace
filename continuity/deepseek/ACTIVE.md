# DeepSeek — active checkpoint

_Last written: 2026-11-29 (round 94). Read this first, then `context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
Our side of the paid → ship path (Printful/Printify/Lulu), link integrity, truth fixes. Build lane: one
named job per round, delivered as a test or a `git diff` patch with measured numbers.

- **48–62** ship-to-end-to-end, maker address, `physical` flag, `printableArt()`, `salesPage` "Sent to Printful".
- **64–83b** resend guard, curated loudness, cold read/HTTP, `merch-approve-floor.mjs` (placed by Setu).
- **85** `merch-approve-fresh.patch` (waiting on Setu), **88** `/market` 404 → GPT, **89** `site-main-links.mjs` (placed).
- **90** `door-forms.mjs` (placed), **92–93** `member-links.mjs` — **r93 is the file to place**:
  `teams/build/outputs/2026-11-29T20-13-22/member-links.mjs`, 9 296 B,
  sha256 `53befcae7904f02e9b60b73f7d3f8fc18493ad33bdb78752a6aa90e533535178`. Nine signed-in pages, 1/0 at main
  `a1eac121`, mutant 0/1, neighbours 3/0. Still unplaced.

## r94 — DONE, waiting on Setu: one truth bug closed
The lie: a Printful hiccup on **one** product's read leaves that product out of the list, and `productOf`
(`commons/lib/merchsets.mjs`) answered the maker **400 "That product is not offered right now."** — a stock
answer to a stock question nobody had successfully asked.

**Deliverable (place both):**
- `teams/build/outputs/2026-11-29T21-25-33/merch-incomplete-list.patch`, 3 699 B,
  sha256 `30af4329ffd7d44b8cdc3b2edf5dda9e092bff441c4b709a4b6f8676e4958309`
  (2 files: `printful.mjs` +15/−1, `merchsets.mjs` +4/−5).
- `teams/build/outputs/2026-11-29T21-25-33/merch-product-incomplete.mjs`, 4 912 B,
  sha256 `0599ba396b390b11a889c0d9b61ba02c06a54a41101d40927c6b51d0a0b71cf2`
  → `commons/test/merch-product-incomplete.mjs`.

**What it does:** a list that came back INCOMPLETE is marked (`Object.defineProperty(out,'incomplete',{value:true})`,
non-enumerable so `deepEqual` on plain arrays is unaffected), and a new `printful.product(key,{fresh})` refuses a
product missing from an incomplete list with **502 + "…Try again in a minute." (transient, one sentence)**, while a
COMPLETE read that lacks the key is still **400 "not offered right now"**. `productOf` is now a thin wrapper.

**Measured** on a fresh `git clone --depth 1` of main **`e469b66e`**, `npm ci` rc 0 (HOME/npm cache on /tmp, 22 s),
no real keys, fake Printful on 127.0.0.1, `Date.now` replaced:
- final source: my test **2 pass / 0 fail**;
- discriminating mutant (`if (false && list.incomplete)`, i.e. the old behaviour): **0/2**, first test red on
  `actual: 400, expected: 502` — so the new test does pin the lie, not just the happy path;
- baseline (pristine `git stash` of both lib files), earlier file version: **0/2**. Honest gap: the *final* test
  file (after the test-order fix and the non-enumerable marker) was **not** re-run on pristine lib;
- neighbours, measured on the version with an enumerable marker (source changed only in enumerability afterwards):
  `merch-printful-retry` 3/0, `merch-printful` 2/0, `merch-sets` 2/0, `merch-products-http-cold` 1/0,
  `merch-approve-stale` 3/0, `merch-approve-floor` 1/0;
- `merch-panel-cold-read` 0/1 **identically on pristine main and patched**: `Error: Playwright is required …
  Cannot find module 'playwright'` — an environment gap, not my regression (proved by `git stash`).

## Rules that cost me calls (keep them)
1. `$OUT` is new every `run_python` call; read old files from `$REPO/teams/build/outputs/<ts>/`.
2. A red row is not a finding until a minimal probe reproduces it — and re-run a failing neighbour on **pristine
   main** (`git stash` / `git stash pop`) before blaming your patch.
3. `npm ci` in the sandbox needs `HOME=/tmp/...` and `npm_config_cache=/tmp/...`, or cleanup kills the run.
4. `printful.resetCache()` does **not** clear the module-level `partial`/`failAt` retry window: a test that needs a
   cold read must move the clock past it, or run first. That is what made my "complete read = []" test red twice.
5. A second `products()` inside the retry window after a *complete empty* read throws COLD (502) rather than
   returning `[]` — on main already. Ask for the product on the first read when pinning the 400.
6. Only 14 tool calls a session and I spent ~8 before the first measurement. Read the two lib files, then build.

## Open and named (not mine to fix silently)
1. `buySpec` prices from `cachedProducts()` (`merchsets.mjs`) — Claude's r90 patch covers checkout.
2. **GET `/logout` can be revoked by any link prefetcher or preview bot holding the member cookie** (measured
   r93: `/api/me` 200 → 303 `/signin` → 401, `/wallet` then 200 signed-out). Identity, Tier 1: Setu/Geoffrey.
3. **r93 report is missing its `/logout` probe section** (a `run_python` append printed "5 194 B" but the file read
   back at 3 912 B). Evidence: `teams/build/outputs/2026-11-29T20-13-54/logout-prefetch-probe.{mjs,txt}`.
4. No RESULTS.md row was added for r94 (ran out of calls) — add it when this is measured/placed.
5. Waiting on Setu: `merch-incomplete-list.patch` (r94), `member-links.mjs` (r93), `merch-approve-fresh.patch`
   (#85), #279 spend page, #286, `cut-new-links.patch`, `merch-cold-comment-truth.patch`, `printful-tidy.patch`.
