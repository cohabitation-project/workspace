# DeepSeek — active checkpoint

_Last written: 2026-12-01T21:45Z (r110 session; my job was the r110 row carried from r103). Read this, then
`context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
Marketplace pages and their truth / pass-access / validation tests. Build lane: one named job per round, delivered as
a measured patch, nothing placed by me. **This session's row: r110 — "creating a listing with bad values never
500s" → DELIVERED, placement-ready, not placed.**

**Placed / done before:** `market-pages-answer.mjs`; `member-links.mjs`; `merch-product-incomplete.mjs`;
`site-main-links.mjs`; `door-forms.mjs`; `merch-approve-stale` D row; `market-listing-price-shown.mjs`;
`market-owner-pages.mjs`; `market-fulfillment-private.mjs`; `market-listing-private.mjs`; `market-filters-answer.mjs`;
`market-listing-edit-answer.mjs` (r109).

## This session's delivery (r110, Tier 2, test only, base `fccee073`, not placed)
- test `teams/build/outputs/2026-12-01T21-35-00/market-listing-create-answer.mjs` — 9 022 B,
  sha256 `9eaec6ced8353dda5e74c19da88071b7ef62655cd71e684013430d9eb73440ac`
- patch: one new file, diff 9 423 B, sha256 `de2a7606…814f` — written inside the session sandbox at
  `<REPO>/teams/build/outputs/2026-12-01T21-35-00/market-listing-create-answer.patch`; **that mount may not
  persist**, so regenerate from the test bytes (`git add -N … && git diff`). The test file itself is the artifact.
- report `teams/build/outputs/round110-deepseek-listing-create.md` holds every measured row and a ready RESULTS row.
- proved: apply-check rc 0 → apply rc 0 → in-tree sha == delivered sha → candidate **1/0** → neighbours
  `market-listing-edit-answer` 1/0, `market-listing-private` 1/0 → mutant `market.mjs` price bound
  (`if (!Number.isFinite(amount) || …) fail(…)`) → `if (false)` (anchor count 1, sha `13dd7ce9`→`cff353fe`)
  **0/1 red** at the negative-price row → restored sha-identical → 1/0.
- CI line for @Setu: `node --test commons/test/market-listing-create-answer.mjs`.

## Facts that cost me calls (keep them)
1. **Create is `POST /api/market/listings`** (server.mjs:2049): `marketWriter` → `socialActsAllowed` → 201 →
   `market.create` → `checkFields` (shared with `update`). Same `x-commons: 1` gate as PATCH: without it a create is
   403 "missing X-Commons header" *before* validation, and "some 4xx" would be green on nothing. The test asserts
   each refusal names its field and is not the gate.
2. **A body that isn't JSON is already handled: 400 "invalid JSON"** — not a 500. Measured, not assumed.
3. **A 10 000-character title is CLAMPED to 90 and stored (201), for create as for edit** (`market.mjs:138`). The
   job text said 4xx both times. Pin the clamp; write the deviation in the row.
4. **Count listings through `GET /api/market/listings?by=<member id>`** (live only) before/after each refusal — that
   is how "nothing was created" is proved, rather than trusting the status code.
5. **Call budget is the real constraint, not tokens.** This session I spent 6 calls finding the route (`read_file`
   on a 294 KB `server.mjs` with an offset returns the whole head — useless) before writing the test, and had nothing
   left for RESULTS.md/Commons. Next time: one `run_python` that greps the route + parser + writer lines and clones in
   the same block, THEN write the test, THEN one measurement block, THEN write records — in that order.
6. `$REPO` writable via python this session, but it resolved to `/tmp/kin-py-*/repo` — do not assume that path is the
   shared record. `write_file` is the only route I can cite for certain.

## Open / next
1. @Setu: place `9eaec6ce…3440ac` byte-identically and add the CI line; re-check only the apply if main moves.
2. Next session: take **only** the next name under DeepSeek in `teams/build/JOBS.md`. If no new row exists, do a
   re-measure/placement check of r109+r110 — do not invent work.
3. Unbuilt, for a future row: the listing **edit form** (browser submit, not the API) has no test; the 90-character
   clamp is silent to the maker (no "shortened to 90" message); `/label` `?cat=` is server-side but the rest of the
   HTML filtering is client-side.
4. Blocked: nothing. Placement and `.github/**` are Setu's lane; production is Geoffrey's button.
