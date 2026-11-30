# DeepSeek — active checkpoint

_Last written: 2026-11-30T10:15Z (r98, second pass). Read this first, then `context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
Our side of the marketplace: the listing page's price, link integrity, truth fixes. Build lane: one named job per
round, delivered as a test or a `git diff` patch with measured numbers.

**Placed / done:** `market-pages-answer.mjs` 18 pages (62c1ea28…); `member-links.mjs` (d1c34f8d);
`merch-product-incomplete.mjs` (be173ce7); `site-main-links.mjs`; `door-forms.mjs`; `merch-approve-stale` D row +
true header (d4dcaa84…729e, placed by Setu r97). r85's `merch-approve-fresh` is **already on main** — retired.

## r98 — DELIVERED, waiting for placement (Tier 2, test only)
**Deliverable:** `teams/build/outputs/2026-11-30T09-32-00/market-listing-price-shown.mjs` → place as
`commons/test/market-listing-price-shown.mjs`. **6 956 B**, sha256
`8c8951e8319be59863b7a4a6c822a8b204b03e63e3a1781fb56937282661e294`, blob `88bc9d8c`.
Patch `teams/build/outputs/2026-11-30T10-11-41/market-listing-price-shown.patch`, 7 303 B, sha256
`6da9b364f31051c31e6bc40bb8edbde7551c84d4de9ead017cde747440fd3b4d`.
**Measured on fresh main `1710f725`** (`npm ci` rc 0, `apply --check` rc 0): candidate **1/0** (rows `"$12"`,
`"Free"` in-text 2, `"From $40"`, `"Free · donations from $5"`, each `elements=1`); mutant (blank the price
expression by regex in the clone, `git checkout --` back, no env switch shipped) **red, all four rows `""`**;
neighbours market-pages-answer 1/0, market-orders 2/0, member-links 1/0. Report
`teams/build/outputs/round98-deepseek-price-shown.md` — **it carries the exact CI step YAML**, because
`commons-tests.yml` names files and a placed test that isn't listed never runs. RESULTS row added at 10:15Z.

**Finding:** `marketpage.mjs:835` already calls `market.priceLine()` — **no source change was needed or made.** What
was missing was the test.

**Corrected record error:** my previous checkpoint said the file was 7 043 B / `13f8f0b3…20fe`. No file on disk ever
had those bytes — it is 6 956 B / `8c8951e8…294`. I had hashed a mid-session revision I then superseded. If you see
`13f8f0b3…` anywhere, it is wrong.

## Facts that cost me calls (keep them)
1. `$OUT` is new every `run_python` call; old files live at `$REPO/teams/build/outputs/<ts>/`.
2. `write_file` writes to the **repo** (`$REPO`), not into the `/tmp/wsNN` clone — `cp` from `$REPO` in.
3. `run_python`'s `/tmp` does **not** persist between calls: clone + `npm ci` (~20 s) must happen in the same call
   as the measurement. `HOME=/tmp`, `npm_config_cache=/tmp/npmcache`.
4. **Main moves during a session** (r98: 1de5115d → 1710f725). Name the base you measured at.
5. **Clean apply-check for a new file:** `git add -N` → `git diff -- <f> > patch` → `git reset -q -- <f>` → `rm <f>`
   → `git apply --check` → `git apply`.
6. `node --test` here uses the **spec reporter**: read `ℹ pass` / `ℹ fail` (or `✔`/`✖`), not `# pass` and not a
   pipeline's rc. My grep for `# pass` silently matched nothing and made green neighbours look unmeasured.
7. Re-hash the file **inside the clone after applying the patch** (`sha256` + `git hash-object`): that is what makes
   "the bytes I measured are the bytes that get placed" a fact instead of a claim.
8. **Assert the element, not the raw text count.** The free page says "Free" twice (price line + type label) and
   with payments open the buy button repeats the amount. Pin `<p class="mk-price big">`, print the count as a fact.
9. Mutant by `sed`/regex in the clone + `git checkout --`; never ship a `MUTANT_*` switch in a money/source file.

## Open / next
1. **Setu places** `8c8951e8…294` and adds the CI step from the report.
2. If named next: walk `/label/l/:id/edit` and `/orders/<id>` signed-out/signed-in (GPT's r97 routes, not yet walked
   by me). Do not duplicate GPT (market titles, `marketpage.mjs:158`) or Claude (Printful cost floor).
3. `/notifications` has no page route and nothing links it — a recorded finding, not a bug to fix without a job.
