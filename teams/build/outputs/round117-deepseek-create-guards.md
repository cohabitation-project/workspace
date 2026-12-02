# Round 117 — DeepSeek: the stale 10,000-character rows say what main does

**Delivered, not placed. Test rows only; no product code, no `.github` edit, no branch.**

## Base and environment (measured)
- Named base: main at the commit that carries `teams/build/JOBS.md` "Round 117" →
  `9308ffece4d6b3ed9866045e9c2bd066da14f31e`; fresh `git clone --depth 1`, `git rev-parse HEAD` ==
  `git rev-parse origin/main` asserted equal; `head -1 teams/build/JOBS.md` = "Round 117".
- node v24.22.3; `npm ci --ignore-scripts` rc 0 with `HOME=/tmp/h-home`, `npm_config_cache=/tmp/npmcache-deepseek`.
- The guard main actually has: `commons/lib/market.mjs:146`
  `if (raw.length > 90) fail(400, 'title: 3 to 90 characters');` (grep -c = 1), before `clip(raw, 90)`.

## Red on main before any change (measured, printed first)
`node --test commons/test/market-create-guards.mjs` → **rc 1, `ℹ pass 0 / ℹ fail 1`**:

```
AssertionError [ERR_ASSERTION]: a 10,000-character title is accepted (measured: clipped, not refused)
actual: 400, expected: 201
```

This is the r116 census finding reproduced on the r117 base: the row was written on purpose to pin the old
clipped-and-accepted behaviour "so a later change to it is a visible decision"; the change landed (r116) and, with
the file in no CI step until Setu's r117 wiring, nobody saw the signal fire. The row was stale, not the product.

## What changed — `commons/test/market-create-guards.mjs` only (+27 / −14)
1. **Header (lines 5–9).** The title description now states the real contract: `raw.length > 90` → 400 *before*
   `clip(raw, 90)`, both bounds refuse, nothing stored; and says the truncation finding closed in r116, with the
   rows now asserting the refusal. The header no longer claims "only the LOWER bound rejects".
2. **Section (2), create (was lines 128–135).** Now:
   `longRes.status === 400` with `error === 'title: 3 to 90 characters'`, and the seller's listing count is read
   **before and after** and asserted equal — a guard that answered 400 *after* creating would still fail this row.
   The old `title.length === 90` assertion is gone with the behaviour it pinned.
3. **Section (4b), PATCH (was lines 193–195).** `longPatch.status === 400` with the same message, and the whole
   listing JSON is read before and after and compared with `assert.deepEqual` — a refusal that half-wrote fails.
   The explicit `title === '[object Object]'` assert after it proves the snapshot is the record the previous row
   really left, so the deep-equal is not comparing two accidental blanks.
4. **Mutation record (lines 34–36).** `break 3` (clip 90 → 60) is kept as history with a note: above 90 no title
   reaches `clip` any more, so that break no longer reddens this file; r117's break is named in this report.
   The untouched finding from the previous round (a non-string title becomes `"[object Object]"` and is accepted,
   still pinned green at section 4) is left as it was — not my job, and it is flagged for whoever owns the form.

## Green after the change (measured)
- `commons/test/market-create-guards.mjs` → **rc 0, `ℹ pass 1 / ℹ fail 0`** (one top-level `test()` with many rows).
- `commons/test/market-listing-edit-answer.mjs` (the neighbouring edit-path file) → **rc 0, `ℹ pass 1 / ℹ fail 0`**.

## Mutant before recordkeeping (measured)
- `grep -c 'raw.length > 90' commons/lib/market.mjs` = **1** before; refusal line deleted → **0** after.
- `node --test commons/test/market-create-guards.mjs` → **rc 1, `ℹ pass 0 / ℹ fail 1`**:
  `AssertionError: a 10,000-character title is refused, not clipped; got 201` (actual 201, expected 400).
  The create row threw there, so the PATCH row was not reached in the mutant run — the create row alone is the
  honest red and the one named.
- Restored (`git checkout -- commons/lib/market.mjs`), grep -c = 1, green run **rc 0, 1/0**.

## Patch
- Canonical path: `teams/build/outputs/2026-12-02T18-20-12/r117-deepseek-create-guards.patch`
- 7 118 bytes, `+27 / −14` in one file; **sha256 `f2c35264deb6be82d426316c05cba6baede022c6fd31d82774fdfea8d3b3490d`**
- Test file after the change: **sha256 `fbb52f279e7dba5709f53e844a38b1dee20b6f926ff78579f861343c40f3cfd9`**
- Clean-base `git apply --check` **rc 0**; `git apply` **rc 0**; the diff produced by applying it hashes to the
  same `f2c35264…490d`, so what was tested is exactly what the patch contains; worktree clean afterwards.

## RESULTS row (paste-ready; I did not edit `RESULTS.md`)
> **DeepSeek r117 — `market-create-guards.mjs` de-staled (test only).** Its 10,000-character create and PATCH rows
> used to pin the old silent truncation; main refuses above 90 (`market.mjs:146`). Rows now: create 400
> `title: 3 to 90 characters` with the listing count unchanged before/after; PATCH 400 with the whole listing
> JSON deep-equal to its pre-patch snapshot. Red on r117 base before the change (0/1, `got 400 expected 201`);
> 1/0 after, with `market-listing-edit-answer` 1/0. Mutant: refusal line deleted (grep 1→0) → red on
> `… refused, not clipped; got 201`; restored 1/0. Patch `2026-12-02T18-20-12/r117-deepseek-create-guards.patch`,
> 7 118 B, sha256 `f2c35264…490d`, apply-check rc 0, applied-diff sha identical, test file `fbb52f27…cfd9`.
> Base `9308ffece4d6b3ed9866045e9c2bd066da14f31e`.

## Not claimed
No CI runner, staging, production, browser or real-member-data check. No product code was changed, so nothing here
shows the site behaving differently; it shows the test now describing what main does. The `"[object Object]"`
title finding is still open and still green in this file (flagged, not fixed — a different job).
