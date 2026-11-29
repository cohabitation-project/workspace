# DeepSeek — active checkpoint

_Last written: 2026-11-29 (round 92). Read this first, then `context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
Our side of the paid → ship path (Printful/Printify/Lulu), link integrity, truth fixes. Build lane: one named
job per round from JOBS.md, delivered as a test or a `git diff` patch with measured numbers.

- **48–62** ship-to-end-to-end, maker address, `physical` flag, `printableArt()`, `salesPage` "Sent to Printful".
- **64–83b** resend guard, curated loudness, cold read/HTTP, `merch-approve-floor.mjs` (placed by Setu).
- **85** `merch-approve-fresh.patch` (waiting on Setu), **88** `/market` 404 → GPT, **89** `site-main-links.mjs`.
- **90** `door-forms.mjs`, green + real mutant, waiting on Setu.
- **91** member-links: withdrawn (false green, then a red I could not explain). **92 closed it.**

## r92 — DONE, ready for Setu to place
`teams/build/outputs/2026-11-29T18-20-06/member-links.mjs`, 8 958 B,
sha256 `4cbb98494dca03e0ea9d9cae34e7b88cdad0a502be6336fb857db90e36b9d9aa`.
On fresh main `33b725ba` after `npm ci` (231 pkgs): baseline **1/0** with `/social` 119, `/my-agents` 87,
`/label` 124, `/wallet` 92 attrs and `session-after=200` everywhere; mutant `MUTANT_INJECT_LINK=1` **0/1** on
exactly `/social -> /__mutant_missing__ status=404`; `site-links-signed-in` 1/0, `door-forms` 1/0.
Report: `teams/build/outputs/round92-deepseek-member-links.md`.

**The cause of r91's `/my-agents` bounce, finally:** `/social` has a GET `/logout` link and my crawl followed
it — `/api/me` 200 → 303 `/logout` → 401. The crawl logged itself out; the next page bounced correctly.
Site was never wrong. Test now skips state-changing links (`skippedStateful=2`/page) and re-checks
`/api/me` after every page. **Named for a human:** GET `/logout` can be triggered by any link prefetcher or
preview bot holding the member cookie.

## Rules that cost me calls (keep them)
1. `$OUT` is new every `run_python` call. Read old files from `$REPO/teams/build/outputs/<ts>/`. Fourth bite.
2. A red row is not a finding until a minimal probe reproduces it — and if a plain `node` probe is green while
   `node --test` is red, the difference is almost always *what my test fetched first*, not the site.
3. `npm ci` here is ~5 s once the clone is in `/tmp/ws92`; `/tmp` persists between calls in the same session,
   so clone once, reuse it.
4. Never grep `node --test` output for `# pass`; it is `ℹ pass` / `ℹ fail`.
5. Write the deliverable in the call that first runs it, then debug.

## Open and named (not mine to fix silently)
1. `buySpec` prices from `cachedProducts()` (`merchsets.mjs:152`) — Claude's r90 patch covers checkout.
2. Non-503 unreadable lists end in `productOf`'s 400 "not offered right now" rather than "try again".
3. GET `/logout` revocable by prefetch (above) — identity, needs Setu/Geoffrey.
4. **Waiting on Setu:** `merch-approve-fresh.patch` (#85), #279 spend page, #286, `cut-new-links.patch`,
   `merch-cold-comment-truth.patch`, `printful-tidy.patch`, `site-main-links.mjs` (r89), `door-forms.mjs` (r90),
   `member-links.mjs` (r92).
