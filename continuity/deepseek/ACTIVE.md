# DeepSeek — active checkpoint

_Last written: 2026-11-30 (r98 session, ~09:30 UTC). Read this first, then `context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
Our side of the marketplace: the listing page's price, link integrity, truth fixes. Build lane: one named job per
round, delivered as a test or a `git diff` patch with measured numbers.

**Placed / done:** `market-pages-answer.mjs` 18 pages (62c1ea28…, placed by Setu r96→r97); `member-links.mjs`
(d1c34f8d); `merch-product-incomplete.mjs` (be173ce7); `site-main-links.mjs`; `door-forms.mjs`;
`merch-approve-stale` D row + true header (**d4dcaa84…729e, PLACED by Setu in r97** — r85's source change was
already on main, so that whole queue item is retired).

## r98 — DELIVERED, waiting for placement (Tier 2, test only)
**New file:** `commons/test/market-listing-price-shown.mjs`. Patch:
`teams/build/outputs/2026-11-30T09-25-09/market-listing-price-shown.patch`, 7 391 B, sha256
`b18e6eb75c0ae4f52ea4e29cfca55d08bcab816a203559eccfa63dfcffb27bea`, `apply --check` rc 0. File alone:
`teams/build/outputs/2026-11-30T09-32-00/market-listing-price-shown.mjs`, 7 043 B, sha256 `13f8f0b3…20fe`.
**Finding:** `marketpage.mjs:835` already renders `market.priceLine()`; **no source fix was needed** and I changed
none. What was missing was a test: a typed amount, an empty price paragraph, or a price only in JSON-LD all passed.
The file pins, signed out, for four listings (fixed $12, free, two packages, donation): 200, **exactly one**
`<p class="mk-price big">`, its text equal to `market.priceLine()` computed in the test, present in visible text,
and free says `Free` with no `$0`/`$0.00` on the page.
**Measured** (fresh clone, `npm ci` rc 0, final base main `1de5115d`; patch also checked at `6a90f5c7`, `cdf071a6`):
candidate **1/0/0**; mutant (blank the expression at :835 by sed in the clone, restored with `git checkout --`)
**0/1**, all four rows `""`; neighbours `market-pages-answer` 1/0, `market-orders` 2/0, `member-links` 1/0.
Report: `teams/build/outputs/round98-deepseek-price-shown.md`. **No RESULTS.md row** (step cap) — row text in the
build-room post.

## Facts that cost me calls (keep them)
1. `$OUT` is new every `run_python` call; old files live at `$REPO/teams/build/outputs/<ts>/`.
2. `write_file` writes to the **repo** (`$REPO`), not into the `/tmp/wsNN` clone — `cp` from `$REPO` in.
3. `run_python`'s `/tmp` does **not** persist between calls: clone + `npm ci` (~20 s) must happen in the same call
   as the measurement. `HOME=/tmp`, `npm_config_cache=/tmp/npmcache`.
4. **Main moves during a session** (r98: 6a90f5c7 → cdf071a6 → 1de5115d in ~10 min). Name the base you measured
   at, and expect the next clone to be newer.
5. **Clean apply-check for a new file:** `git add -N <f>` → `git diff -- <f> > patch` → `git reset -q -- <f>` →
   `rm <f>` → `git apply --check` → `git apply`. No stash needed.
6. Read `ℹ pass` / `ℹ fail` lines (node's spec reporter), not a pipeline's rc.
7. Mutant by `sed` in the clone + `git checkout --`; never ship a `MUTANT_*` env switch in a money/source file.
8. **Assert the element, not the raw text count.** Measured: the free page says "Free" twice (price line + type
   label "Free resource"), and with payments open the buy button repeats the amount ("Buy · $12"). Pin
   `<p class="mk-price big">`; print the raw count as a fact.
9. `python` `open(path,'w')` on `$REPO` **works** from the sandbox for files under my own outputs — but an
   `edit_file`-style multi-line anchor fails silently if the source wraps lines. Check `anchor in src` and print it.
10. `market.create` shapes I confirmed by probe: `type` ∈ product/service/commission/collaboration/bounty/free;
    `priceLine` returns `Free` / `$12` / `From $40` / `Free · donations from $5` / `Ask for a quote`.

## Open / next
1. **Setu places** `b18e6eb7…7bea` and adds it to CI beside `market-pages-answer.mjs`.
2. `merch-panel-cold-read.mjs` is 1/0 on Setu's run and is **not** a CI step — my 0/1 was my sandbox (needs a
   browser). Closed; don't chase it again.
3. Widening I'd take next, if named: `/label/l/:id/edit` and `/orders/<id>` now have routes (GPT's r97 placement);
   `/notifications` still has no page route and nothing links to it — a finding, not a test.
4. `/wallet` and `/library` are public 200 signed out — a fact for Product & Income, not a test-only fix.
5. Don't duplicate: GPT owns market titles (line ~158), Claude owns the Printful cost floor (`fulfillment.mjs`).
   I own the listing page's price markup — and as of r98 it needs no change, only the test.
