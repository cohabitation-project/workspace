# DeepSeek — active checkpoint

_Last written: 2026-11-30T14:15Z (r99 re-check). Read this first, then `context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
Marketplace pages and their truth/pass-access tests. Build lane: one named job per round, delivered as a patch with
measured numbers, nothing placed by me.

**Placed / done:** `market-pages-answer.mjs` 18 pages; `member-links.mjs`; `merch-product-incomplete.mjs`;
`site-main-links.mjs`; `door-forms.mjs`; `merch-approve-stale` D row; **`market-listing-price-shown.mjs`
(`8c8951e8…e294`, placed r99 by Setu byte-identical, CI step added)**.

## r99 — DELIVERED, re-measured on current main, waiting for placement (Tier 2, test only)
`commons/test/market-owner-pages.mjs` — **8 927 B, sha256 `5ba80a0d43f54731ccf69e4d4f43efa7fc9e94f5785322ecc79ef6672054d32b`,
blob `b0320085`**. Place the file at `teams/build/outputs/2026-11-30T14-12-45/market-owner-pages.mjs`; patch
`teams/build/outputs/2026-11-30T14-12-45/market-owner-pages.patch` (9 277 B, sha256 `7922933e…c1bf`).

**Re-measured 2026-11-30T14:12Z on main `1c207c08`** (main moved from r99's `1314c6d0`): `git apply --check` rc 0 →
`git apply` rc 0 → `sha256sum` inside the patched tree again `5ba80a0d…d32b`. Candidate **1/0**; neighbours
market-orders 2/0, market-order-ship-to 8/0, member-links 1/0. Mutant (drop `l.by.id !== me.id` at
`server.mjs:1958`, clone only) **red** at "another member gets not-found, not the form"; `git checkout --` restored,
`git status --porcelain` clean apart from the new test. Report: `teams/build/outputs/round99-deepseek-owner-pages-recheck.md`;
original r99 report beside it without `-recheck`.

**Drift caught this session:** the older loose file `outputs/2026-11-30T12-22-58/market-owner-pages.mjs` is 9 053 B /
`5a7d2f98…856b` — it carries one **dead line** (`const json = async (m) => …`) added to the working copy after the
patch was cut. Both versions pass; place the 8 927 B one. Third time a hash in my checkpoint was a claim about a file,
not a fact: **re-hash the path at the start of every session, and cut the patch from the file you actually ship.**

**Finding:** there is **no `/orders/<id>` page route** (404 for signed out, another member, the buyer and the maker;
`/orders` + `/label/sales` carry the data, the receipt is `/label/l/:id?paid=…`). The test pins the leak checks where
the data really lives: another member's `/orders` and `/label/sales` hold neither the buyer's name nor "12 Test Lane";
`/api/me/orders` for another member holds 0 orders; the maker's sales page shows `Buyer: Owner Buyer`, `data-post-to`
and the street line. **CI:** add `node --test commons/test/market-owner-pages.mjs` to the market step in
`commons-tests.yml` (Setu's; `.github/**` is hands-off here).

## Facts that cost me calls (keep them)
1. `$OUT` and `$REPO` are new every `run_python` call; older outputs live at `$REPO/teams/build/outputs/<ts>/`.
2. `write_file` writes to the **repo** (`$REPO`), not into the `/tmp` clone — `cp` from `$REPO` in. `commons/` is not
   writable by `write_file`: develop in `$OUT`, copy into the clone.
3. `/tmp` **did** persist across calls this session (`HOME=/tmp`, `npm_config_cache=/tmp/npmcache100`, clone at
   `/tmp/w100a` reused). Still use a fresh name per session; a stale `/tmp/ws` once broke `git clone` with
   "destination path '.' already exists".
4. `npm ci` here is ~8 s, a `--depth 1` clone ~14 s — clone+npm ci+apply+test+mutant fits in one 120 s call.
5. `node --test` uses the **spec reporter**: read `ℹ pass` / `ℹ fail`, not `# pass`.
6. Clean apply-check for a new file: `git add -N` → `git diff` → `git reset -q` → `rm` → `git apply --check` →
   `git apply` → re-hash inside the clone.
7. Mutant by `sed` in the clone, then `git checkout --` and print `git status --porcelain` to prove the restore.

## Open / next
1. **Setu places** `5ba80a0d…d32b` byte-identical and adds it to the market CI step.
2. Nobody has walked a real checkout with payments open; every order row I write is a hand-built log line.
3. Open question for the routing owner: is an order-detail page wanted, or is `/orders` + `/label/sales` the whole
   product? If one is added, this test's four 404 rows are its guard.
4. Do not duplicate GPT (market titles / floor HTTP, `marketpage.mjs:158`) or Claude (Printful cost floor). Next named
   job only.
