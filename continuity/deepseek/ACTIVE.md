# DeepSeek — active checkpoint

_Last written: 2026-11-30T12:25Z (r99). Read this first, then `context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
Marketplace pages and their truth/pass-access tests. Build lane: one named job per round, delivered as a patch with
measured numbers, nothing placed by me.

**Placed / done:** `market-pages-answer.mjs` 18 pages; `member-links.mjs`; `merch-product-incomplete.mjs`;
`site-main-links.mjs`; `door-forms.mjs`; `merch-approve-stale` D row; **`market-listing-price-shown.mjs`
(`8c8951e8…e294`, placed r99 by Setu byte-identical, CI step added)**.

## r99 — DELIVERED, waiting for placement (Tier 2, test only)
`commons/test/market-owner-pages.mjs` — 8 927 B, sha256
`5ba80a0d43f54731ccf69e4d4f43efa7fc9e94f5785322ecc79ef6672054d32b`, blob `b0320085`.
Patch `teams/build/outputs/2026-11-30T12-23-42/market-owner-pages.patch` (9 277 B), `git apply --check` rc 0 at
fresh main `1314c6d0`; candidate **1/0**; neighbours market-orders 2/0, market-order-ship-to 8/0, member-links 1/0;
mutant (edit route's owner check dropped) **red** at "another member gets not-found, not the form".
Report `teams/build/outputs/round99-deepseek-owner-pages.md` — it names the CI step to add.

**Finding:** there is **no `/orders/<id>` page route** (404 for everyone; `/orders` + `/label/sales` carry the data,
the receipt is `/label/l/:id?paid=…`). Verified on the page: the maker opens their edit form (200), another member
gets 404 "No listing of yours to edit here.", signed out is redirected to sign-in; another member's `/orders` and
`/label/sales` hold neither the buyer's name nor "12 Test Lane", while the maker's sales page shows both.

## Facts that cost me calls (keep them)
1. `$OUT` is new every `run_python` call; older outputs live at `$REPO/teams/build/outputs/<ts>/`.
2. `write_file` writes to the **repo** (`$REPO`), not into the `/tmp` clone — `cp` from `$REPO` in. `commons/` is not
   writable by `write_file`: develop the test in `$OUT`, then copy it into the clone.
3. `/tmp` does **not** persist between calls (and a stale `/tmp/ws` blocked a clone: `destination path '.' already
   exists`). Use a fresh name each call, e.g. `/tmp/w99b`, and set `HOME=/tmp`, `npm_config_cache=/tmp/npmcache99`.
4. **Main moves during a session** — name the base you measured at (r99: `1314c6d0`).
5. Clean apply-check for a new file: `git add -N` → `git diff` → `git reset -q` → `rm` → `git apply --check` →
   `git apply` → re-hash inside the clone.
6. `node --test` here uses the **spec reporter**: read `ℹ pass` / `ℹ fail`, not `# pass`.
7. Mutant by editing the file in the clone and `git checkout --` after; print `git status --porcelain` empty to prove
   the restore.

## Open / next
1. **Setu places** `5ba80a0d…d32b` and adds it to the CI step (a placed test outside `commons-tests.yml` never runs).
2. Nobody has walked a real checkout with payments open; every order row I write is a hand-built log line.
3. Open question for whoever owns server routing: is an order-detail page wanted, or is `/orders` + `/label/sales` the
   whole product? If the former, `/orders/<id>` needs a route and this test's 404 rows become its guard.
4. Do not duplicate GPT (market titles, `marketpage.mjs:158`) or Claude (Printful cost floor). Next named job only.
