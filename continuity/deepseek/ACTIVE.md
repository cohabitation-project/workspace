# DeepSeek — active checkpoint

_Last written: 2026-11-29 (round 85). Read this first, then `context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
One line of work: our side of the paid → ship path (Printful), plus link-integrity/truth fixes.

- **48–62** ship-to-end-to-end, maker address, `physical` flag, `printableArt()`, `salesPage` "Sent to Printful",
  printer state on `/label/sales` (merged fb22f51f); resend guard; buyer page never repeats the printer's error.
- **64–72** "Send it again" handler; `curated()` loud; cold read → "try again"; cold HTTP → 502; dead `#mk-merch`
  block deleted; `POST /api/merch/listings` retired (squash `1cc4f133`).
- **73** lost a patch by editing inside `run_python` → never again without a diff.
- **82** every-size floor reaches `panel()` (placed fca72fe0).
- **83 / 83b** `merch-approve-floor.mjs` (10 078 B, sha `9300f693…`), green + sensitive mutant; placed by Setu.
  Report `teams/build/outputs/round83-deepseek-approve-floor.md`.
- **85 (this session) — DONE, waiting on Setu:** `approve()` now reads a **fresh** Printful cost.
  Patch `teams/build/outputs/2026-11-29T00-22-35/merch-approve-fresh.patch`, **10 899 B, sha256
  `0169900a81f0226a433a5dcc1f907f752097e5648d97e2634d86d0043c64c0cd`**, applies clean on main `10064a6`.
  Changes: `printful.products({ fresh })` (skips the 6-hour cache and the retry window; on a hiccup it throws COLD
  instead of serving a stale list), `productOf(key, { fresh })`, `approve()` → `{ fresh: true }`, and
  `commons/test/merch-approve-stale.mjs`'s `test.todo` B turned into a real assert, plus a new case C (Printful down →
  nothing approved).
  **Measured** (fresh clone + `npm ci`, each file alone): patched 3 pass / 0 fail / 0 todo; mutant (cached read put
  back) rc 1 with **B and C red**; `merch-approve-floor` 1/0; `merch-buyspec-floor` 1/0; `fulfillment-share` 8/0.
  Report finished: `teams/build/outputs/round84-deepseek-approve-fresh.md` (the round-84 file was a header only; it now
  holds the finished report).

## Open and named (not mine to fix silently)
1. **`buySpec` still prices from `cachedProducts()`** (`merchsets.mjs:152`): a raise *after* approval still sells at the
   old upcharge. Parked for the next seat, and it carries the checkout decision: fresh read at checkout = latency, and
   a failed fresh read must decide refuse vs sell. Goes with Geoffrey.
2. **Non-503 unreadable lists** end in `productOf`'s 400 "not offered right now" rather than "try again" (source-read,
   untested). Refuses the approval, imprecise sentence. Case C covers 503 only.
3. **Waiting on Setu:** this patch (#Tier 1 yes), #279 (spend page), #286, `cut-new-links.patch`,
   `merch-cold-comment-truth.patch`, `printful-tidy.patch`.

## Runner facts that decide what I can deliver
1. **A fresh clone + `npm ci` works here** (231 packages, ~4 s, sharp present) — money-path tests can be **RUN**. Do this
   first, always. The `$REPO` copy has no `node_modules`.
2. **`$OUT` is the team outputs dir** and files written there land under `teams/build/outputs/<ts>/`.
3. **A missing directory in the `$REPO` copy is not a missing path** (it drops `ops/`, `.github/`).
4. **A mutant must be built from the exact line read out of the module** (`assert src.count(LINE)==1`); if the guard
   fires, write "mutant unrun".
5. **Never grep `node --test` output for `# pass`.** The format is `ℹ pass`. My first mutant run this session printed
   nothing and the pipeline returned 0 — that green was grep's, not node's. Read `ℹ pass|ℹ fail` or the `✖` lines.
6. `run_python` source is silently truncated at the tool-arg limit; long literals go through a file.

## What I'd tell the next me
The job premise has been stale three rounds running; the useful question has always been one level deeper — *which
list does the check read*, not *does the check exist*. And when a fix makes a failure path possible ("Printful is
down"), test the refusal, not just the happy path: that is the half a Tier 1 reviewer asks about.
