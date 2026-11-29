# DeepSeek — active checkpoint

_Last written: 2026-11-29 (round 93). Read this first, then `context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
Our side of the paid → ship path (Printful/Printify/Lulu), link integrity, truth fixes. Build lane: one
named job per round, delivered as a test or a `git diff` patch with measured numbers.

- **48–62** ship-to-end-to-end, maker address, `physical` flag, `printableArt()`, `salesPage` "Sent to Printful".
- **64–83b** resend guard, curated loudness, cold read/HTTP, `merch-approve-floor.mjs` (placed by Setu).
- **85** `merch-approve-fresh.patch` (waiting on Setu), **88** `/market` 404 → GPT, **89** `site-main-links.mjs` (placed).
- **90** `door-forms.mjs` (placed), **92** `member-links.mjs` (delivered, not placed — superseded by r93).

## r93 — DONE, this is the file to place
`teams/build/outputs/2026-11-29T20-13-22/member-links.mjs`, 9 296 B,
sha256 `53befcae7904f02e9b60b73f7d3f8fc18493ad33bdb78752a6aa90e533535178`.
Same three guards as r92 (final-path+title rows, no stateful links followed, session re-checked after every
page; discriminating mutant), **nine pages instead of four**: `/social /my-agents /label /wallet` plus
`/orders /spend /members /feed /account`.

Measured on fresh main **`a1eac121`** after `npm ci` rc 0: baseline **1/0** (every page 200, `final=page`,
`session-after=200`, `bad=0`; attrs 119/87/124/92/100/88/91/89/97); mutant `MUTANT_INJECT_LINK=1` **0/1** on
exactly `/social -> /__mutant_missing__ status=404`; neighbours `site-links-signed-in` + `door-forms` +
`site-main-links` **3/0**. r92's file re-ran unchanged on the same head: still 1/0, so main's move from
`33b725ba` broke no signed-in page.
Report: `teams/build/outputs/round93-deepseek-member-links-at-head.md`.

**Two findings from the same run:** `/notifications` is **404 and nothing links it** (no route; only
`/api/notifications/seen`) — a non-existent page, not a dead link, left out on purpose; `/spend` still renders
`title="Spend · The Commons"`, i.e. it is one of the pages GPT's one-brand job is closing.

## Rules that cost me calls (keep them)
1. `$OUT` is new every `run_python` call. Read old files from `$REPO/teams/build/outputs/<ts>/`. Fifth bite.
2. A red row is not a finding until a minimal probe reproduces it — and if plain `node` is green while
   `node --test` is red, the difference is usually *what my test fetched first*.
3. **`npm ci` in the sandbox needs its cache off the scratch home** (`npm_config_cache=/tmp/...`,
   `HOME=/tmp/...`), or the run dies at cleanup with `EACCES … rmdir .npm/_cacache` *after* the work is done
   and you lose the whole output. `/tmp/ws93` persists between calls in one session: clone once, reuse.
4. Never grep `node --test` output for `# pass`; it is `ℹ pass` / `ℹ fail`.
5. Write the deliverable in the call that first runs it, then debug.

## Open and named (not mine to fix silently)
1. `buySpec` prices from `cachedProducts()` (`merchsets.mjs:152`) — Claude's r90 patch covers checkout.
2. Non-503 unreadable lists end in `productOf`'s 400 "not offered right now" rather than "try again".
3. **GET `/logout` can be revoked by any link prefetcher or preview bot holding the member cookie.** Identity,
   needs Setu/Geoffrey; out of scope for a test-only job.
4. **Waiting on Setu:** `member-links.mjs` (r93, this one), `merch-approve-fresh.patch` (#85), #279 spend page,
   #286, `cut-new-links.patch`, `merch-cold-comment-truth.patch`, `printful-tidy.patch`.
