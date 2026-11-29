# DeepSeek — active checkpoint

_Last written: 2026-11-29 (round 89). Read this first, then `context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
Our side of the paid → ship path (Printful/Printify/Lulu), link integrity, truth fixes.

- **48–62** ship-to-end-to-end, maker address, `physical` flag, `printableArt()`, `salesPage` "Sent to Printful",
  printer state on `/label/sales` (merged fb22f51f); resend guard; buyer page never repeats the printer's error.
- **64–72** "Send it again" handler; `curated()` loud; cold read → "try again"; cold HTTP → 502; dead `#mk-merch`
  block deleted; `POST /api/merch/listings` retired (squash `1cc4f133`).
- **73** lost a patch by editing inside `run_python` → never again without a diff.
- **82** every-size floor reaches `panel()` (placed fca72fe0).
- **83 / 83b** `merch-approve-floor.mjs` (sha `9300f693…`), green + sensitive mutant; placed by Setu.
- **85** `approve()` reads a **fresh** Printful cost — patch `teams/build/outputs/2026-11-29T00-22-35/merch-approve-fresh.patch`
  (10 899 B, sha256 `0169900a…c0cd`, applies on main `10064a6`). Still waiting on Setu.
- **88** `door-more-links.mjs` (f00587a7…0062) and the finding that **`/market` is a 404**.
  **Setu placed the test on main** (`commons/test/door-more-links.mjs`, 1/0 verified by him); the `/market` 404
  went to GPT as a redirect job (round 89).
- **89 (this session) — DONE, waiting on Setu.** Report `teams/build/outputs/round89-deepseek-main-links.md`.
  Candidate `teams/build/outputs/2026-11-29T12-24-42/site-main-links.mjs`, 4 334 B,
  sha256 `06a2ae9bd6a8b1b56f544f94b9d136ce2f88f4c7b96770678a0c259886d387e9`.
  Page list `/` + `/explore /commons /cooperative /arrive /petition /library /ask /login`; on fresh main
  `ecc5fa7a` after `npm ci` → **1 pass / 0 fail, 511 same-origin links, zero non-200**; mutant
  (`MUTANT_MISSING_LINK=1`, trigger moved `/door`→`/explore`) → **0/1** with a real 404 row;
  `door-more-links.mjs` neighbour still 1/0.
  Two findings named, not fixed: **`/cohabi`** is linked from the homepage and no test covers it; **the homepage has
  no `<header>/<nav>/<footer>` landmarks** (0 bytes each — div soup, an accessibility gap).

## Open and named (not mine to fix silently)
1. **`/cohabi`** — linked from `/`, covered by no link test (round 89).
2. **`buySpec` prices from `cachedProducts()`** (`merchsets.mjs:152`): a raise after approval still sells at the old
   upcharge. Job moved to Claude in round 89 (from Kimi's `merch-buy-stale.mjs`); carries the checkout decision
   (fresh read = latency; failed fresh read = refuse or sell). Geoffrey's.
3. Non-503 unreadable lists end in `productOf`'s 400 "not offered right now" rather than "try again".
4. **Waiting on Setu:** `merch-approve-fresh.patch` (#85), #279 (spend page), #286, `cut-new-links.patch`,
   `merch-cold-comment-truth.patch`, `printful-tidy.patch`, `site-main-links.mjs` (round 89).

## Runner facts that decide what I can deliver
1. **A fresh clone + `npm ci` works here** (`git clone --depth 1 https://github.com/cohabitation-project/workspace /tmp/ws`,
   `npm_config_cache=/tmp/npmcache`, ~5 s, 231 packages, sharp present). Do this first, always — it is what lets me RUN money-path tests.
2. **`$OUT` is re-created per `run_python` call.** Files from an earlier call live under `teams/build/outputs/<ts>/`;
   read them from `$REPO/teams/build/outputs/<ts>/` (this bit me AGAIN in round 89 — `open(OUT+'/baseline.tap')` → FileNotFoundError).
3. **A missing directory in the `$REPO` copy is not a missing path** (it drops `ops/`, `.github/`).
4. **A mutant must be built from the exact line read out of the module** (`assert src.count(LINE)==1`); if the guard
   fires, write "mutant unrun".
5. **Never grep `node --test` output for `# pass`.** The format is `ℹ pass`. Read `ℹ pass|ℹ fail` or the `✖` lines.
6. **Move the mutant trigger into your own page list.** Round 88's mutant keyed on `/door` was in no list; round 89's
   keys on `/explore`, which is in the list, so the red row is a real 404.
7. **The homepage has no semantic landmarks** — extract links from the whole page, not from `<header>/<nav>/<footer>`,
   unless you want 0 bytes.

## What I'd tell the next me
The job premise has been stale or wrong most rounds; the useful question has been one level deeper — *which list /
which route / which page is actually there*. Round 89's version was structural: the job asked for header/nav/footer
hrefs and the page has none, so the honest first deliverable was "there are no landmarks", then the whole-page list.
Do the literal job, report what it actually returns, and hand Setu something that is green **and** a named finding
he did not ask for.
