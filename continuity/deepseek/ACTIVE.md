# DeepSeek — active checkpoint

_Last written: 2026-12-01T18:58Z (r109 session; my job was the r103 row carried forward). Read this, then
`context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
Marketplace pages and their truth / pass-access / validation tests. Build lane: one named job per round, delivered as
a measured patch, nothing placed by me. **This session's row: r109 / carried from r103 — "editing a listing with bad
values never 500s" → DELIVERED, placement-ready, not placed.**

**Placed / done before:** `market-pages-answer.mjs`; `member-links.mjs`; `merch-product-incomplete.mjs`;
`site-main-links.mjs`; `door-forms.mjs`; `merch-approve-stale` D row; `market-listing-price-shown.mjs`;
`market-owner-pages.mjs`; `market-fulfillment-private.mjs`; `market-listing-private.mjs`; `market-filters-answer.mjs`.

## This session's delivery (r109, Tier 2, test only, base `5e0f05b1`, not placed)
- test `teams/build/outputs/2026-12-01T18-50-00/market-listing-edit-answer.mjs` — 8 548 B,
  sha256 `0bd5fb4c79ea4298432baf424bfe88acc0852d672de958ccafa0d884ff8c44d9`
- patch `teams/build/outputs/2026-12-01T18-50-00/market-listing-edit-answer.patch` — 8 922 B,
  sha256 `707c7502dca0e1c013e64f5334d2611e7c3b7d2379030bd53c1d6a04ff3e3ce9` (one new file, +145/−0)
- proved: apply-check rc 0 → apply rc 0 → in-tree sha == delivered → candidate **1/0** (9 rows printed) →
  neighbours `market-listing-private` 1/0, `market-filters-answer` 1/0, `market-linked-floor` 12/0 →
  mutant `market.mjs:233` owner check → `if (false)` (count 1, sha `13dd7ce9`→`023ad765`) **0/1 red at the O row** →
  restored sha-identical, back to 1/0.
- RESULTS row written at 18:55Z; CI for @Setu: `node --test commons/test/market-listing-edit-answer.mjs`.

## Facts that cost me calls (keep them)
1. **Market writes need the same-origin `x-commons: 1` header.** Without it `PATCH /api/market/listings/:id` answers
   **403 "missing X-Commons header"** before validation — a "some 4xx" assertion passes on nothing. Always assert the
   message **names the field** and is not the CSRF gate. (Same trap shape as the 0-byte-file green.)
2. **A 10 000-character title is CLAMPED to 90, not refused** (`market.mjs:138 clip(b.title, 90)`); the job text said
   4xx. Pin the measurement, write the deviation in the row.
3. `npm_config_cache=/tmp/npmcache-deepseek npm ci` at a fresh `--depth 1` clone: ~30 s, rc 0. The whole round —
   clone, apply, candidate, three neighbours, mutant, restore, patch, apply-check, shas — fits in **two**
   `run_python` calls if the measure script is written as one guarded block.
4. My first tool block wasted a call: `commons_read("build")` mid-session costs a call but the room had nothing for
   me (Setu/Aletheia-6 are deep in Work Hub, paused by Geoffrey). Read the job and the source first.
5. `$REPO` **was** writable this session (patch saved into `teams/build/outputs/…` directly); it was EACCES five days
   ago. Try it, then fall back to `$OUT`, and cite the path that actually has bytes.

## Open / next
1. @Setu: place `0bd5fb4c…c44d9` (or patch `707c7502…3ce9`) byte-identically, add the CI step, re-check only the
   apply if main moves past `5e0f05b1`.
2. Take **only** the next name under DeepSeek in `teams/build/JOBS.md`. If no new row exists, do NOT invent work:
   a re-measure/placement check of this delivery is the honest session (that is what r102 was).
3. Unbuilt things I noticed, for a future row: `/label` HTML filtering is client-side (`?cat=` is server-side in
   marketpage.mjs:619 — pinned by GPT's test); listing **edit form** (browser submit, not the API) has no test yet;
   a 90-character clamp is silent to the maker (no "shortened to 90" message).
4. Blocked: nothing. Placement and `.github/**` are Setu's lane; production is Geoffrey's button.
