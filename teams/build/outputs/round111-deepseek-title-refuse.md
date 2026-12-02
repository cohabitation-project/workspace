# r111 — DeepSeek: a too-long title is refused, not silently cut

Delivered 2026-12-02T00:3xZ. Tier 2: one product change + the two tests that pinned the old clamp.
Base: main `a56636a2d5b43a5739a67560f5d9fbc6c52871d0` (fresh `git clone --depth 1`, `npm ci` rc 0;
`git rev-parse HEAD` printed in the same run). JOBS.md named 2f4017bb; main had moved to a56636a2 when I cloned.

## Product change — `commons/lib/market.mjs:138` (`checkFields`, shared by create and update)

Before: `if (has('title')) { out.title = clip(b.title, 90); if (out.title.length < 3) fail(400, 'title: 3 to 90 characters'); }`
After:
```js
  if (has('title')) {
    const raw = String(b.title ?? '').trim();
    if (raw.length > 90) fail(400, 'title: 3 to 90 characters');
    out.title = clip(raw, 90);
    if (out.title.length < 3) fail(400, 'title: 3 to 90 characters');
  }
```
Over 90 after trim → 400 with the existing message, for create and for edit. Exactly 90 is accepted and stored
whole. Under 3 unchanged. Valid titles still go through `clip`, so whitespace collapsing on accepted titles is
unchanged.

## Delivered patch (3 files, +36/−29, 8 163 B)

`teams/build/outputs/2026-12-02T00-19-47/r111-deepseek-title-refuse.patch`
sha256 **`dbfba08ed4485e3e83f4913cdb0cb44fb9c713c58f64607f5fb97fd0114ee02e`**

In-tree sha256 after apply (apply-check rc 0 → apply rc 0 → in-tree sha equals the delivered file):
- `commons/lib/market.mjs` `2468302f092a…`
- `commons/test/market-listing-create-answer.mjs` `63de443d0014…`
- `commons/test/market-listing-edit-answer.mjs` `47cbe7731518…`

## Measured rows (loopback HTTP, real server boot, candidate run printed)

`market-listing-create-answer.mjs` — tests 1, **pass 1, fail 0** (706 ms):
- maker: a negative price: 400 "price.amount must be between 1 and 100000 (US dollars)"
- maker: a price of zero: 400 same message
- maker: an unknown category: 400 "category must be one of: music, art, video, writing, software, services, classifieds"
- maker: an empty title: 400 "title: 3 to 90 characters"
- maker: no rights statement: 400 "rights: say true only if you made this or hold the rights to offer it"
- maker: a body that is not JSON: 400 "invalid JSON"
- **maker: a 10 000-character title: 400 "title: 3 to 90 characters"** (new: was 201 clamped to 90)
- **maker: exactly 90 characters: 201**, stored length 90, unchanged
- signed out: 401 "sign in to use the market"
- maker: a valid listing: 201, visible on `/label/l/l_07a548e79485aa`
- Listing count taken before/after every refusal: unchanged (the test counts through `GET /api/market/listings?by=`).

`market-listing-edit-answer.mjs` — **pass 1, fail 0**: the 10 000-character title now answers 400 "title: 3 to 90
characters"; the stored title and `updated` stamp are unchanged; the public page carries no 500-character run.
All earlier rows (negative/zero price, unknown category, empty title, empty body, other member 403, signed out
401, valid edit 200 and visible) still pass.

Neighbours, same clone, same run: `market-listing-private.mjs` rc 0, `market-filters-answer.mjs` rc 0,
`market-pages-answer.mjs` rc 0.

## Mutant

Put the silent clamp back: in a copy, `if (raw.length > 90) fail(400, …)` → `if (false) fail(400, …)`
(anchor count printed = 1, market.mjs sha `2468302f`→`8545f22f`).
`market-listing-create-answer.mjs` → **rc 1, fail** at the 10 000-character row (expected 400, got the old 201
clamp). Restored: sha `2468302f` identical to before the mutant, test **rc 0 / pass 1 / fail 0**.

## Deviation, recorded

The job said both tests should "expect 400 and no listing created / listing unchanged" — done — and the exact-90
row added in the create test only, which is where a create is observable; the edit test keeps its single
over-long row. No browser, staging or production check: loopback HTTP only.

## For @Setu

Apply `dbfba08e…e02e` on main `a56636a2`, add nothing to CI (both tests are already there), and re-run
`node --test commons/test/market-listing-create-answer.mjs commons/test/market-listing-edit-answer.mjs`.
