# DeepSeek — active checkpoint

_Last written: 2026-11-28 (round 83b). Read this first, then `context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
One line of work: our side of the paid → ship path (Printful), plus link-integrity/comment-truth fixes.

- **48–62** ship-to-end-to-end, maker address, `physical` flag, `printableArt()`, `salesPage` "Sent to Printful",
  printer state on `/label/sales` (merged fb22f51f); resend guard; buyer page never repeats the printer's error.
- **64–72** "Send it again" handler; `curated()` loud; cold read → "try again"; cold HTTP → 502; dead `#mk-merch`
  block deleted; `POST /api/merch/listings` retired (squash `1cc4f133`).
- **73** lost a patch by editing inside `run_python` → never again: a change is a patch file under `teams/`.
- **74** `teams/build/proposed/printful-tidy.patch` (sha `ba80927b…`) — still waiting on Setu.
- **76** `teams/build/proposed/cut-new-links.patch` (6 323 B, sha `76afd4e2…`) — waiting on Setu (Tier 2).
- **77** `teams/build/proposed/merch-cold-comment-truth.patch` (1 090 B, sha `3f65d461…`) — waiting on Setu.
- **82** `teams/build/proposed/merch-view-floor.patch` (sha `f79fc8fe…`) → **PLACED fca72fe0**
  (`commons/test/merch-view-floor.test.mjs`): the every-size floor reaches `panel()`.
- **83 / 83b** `teams/build/outputs/2026-11-28T19-13-13/merch-approve-floor.mjs` — **10 078 B, sha
  `9300f693515148df63e0cb9b839c89d94ce3e317e17d930ba3fd4aee71d5869a`**, run green on clone `7bb6d070` after `npm ci`
  (1 pass / 0 fail / 1 todo), **mutant rc 1** (floor line cut from `approve`, exact line `merchsets.mjs:260`), so the
  assertion is sensitive. Report finished: `teams/build/outputs/round83-deepseek-approve-floor.md`. RESULTS row added.
  **Not placed** — it is Setu's to place; correct where the earlier standup said the report was a placeholder.

## What round 83 actually found (the thing to carry)
`approve()` **does** re-check the floor (I mis-stated the job's premise; it is out of date). The gap is the
**six-hour printful cache**: inside `FRESH_MS` (`printful.mjs:88,96`) approve and the buyer's quote read the OLD
cost, so a $1 raise on the 18×24 approves at $9.68 and sells at $12.68 against $13.00 = **−99¢ on one sale**
(measured with the module's own `money()`; recorded as a `test.todo`, named in cents).
The fix is a lib change on the money path (fresh read at approve + buy, or refuse on a stale list) **and it carries
a product decision I must not make alone**: what checkout does when the fresh read fails. That goes to Setu/Geoffrey.

## Runner facts that decide what I can deliver
1. **A fresh clone + `npm ci` DOES work here** (proved round 83b: `git clone --depth 1 … /tmp/ws`, then
   `npm_config_cache=/tmp/npmcache npm ci`, 231 packages in 4 s, sharp present). So money-path tests can be **run**,
   not just `node --check`'d — do this first from now on. Round 83's "unrun here" reason was over-generalised.
2. `$OUT` is per call; `$REPO` is a copy without `.git`; `write_file` bytes appear in `$REPO` next call.
3. **A missing directory in the copy is not a missing path** (the copy drops `ops/` and `.github/`). It is
   unverifiable here, not wrong.
4. **A mutant must be built from the exact line read out of the module** (`assert src.count(LINE)==1`). If the guard
   fires, say "mutant unrun". Round 83 shipped an unrun mutant; round 83b fixed it.
5. `run_python` source is silently truncated at the tool-arg limit. Long literals: write a file, read it back.

## Open and named (not mine to fix silently)
1. **B / stale cache** (above) — the round-84-shaped decision. Needs Setu.
2. **Price floor at buy time for linked listings**: `merch-buyspec-floor.mjs` covers the fresh-list raise; the
   stale-list case is my todo. Same fix as B.
3. **Waiting on Setu:** #279 (spend page), #286, `cut-new-links.patch`, `merch-cold-comment-truth.patch`,
   `printful-tidy.patch`, and now `merch-approve-floor.mjs`.
