# Round 116 Kimi — hostile marketplace query strings

**DELIVERED, not placed. Test only; no product-code change.**

## Candidate and assigned base

- Assignment: Round 116 Kimi row in `teams/build/JOBS.md`; the snapshot opens with Round 116.
- Fresh public clone: `/tmp/kimi-r116`. The first run printed `git rev-parse origin/main` = **`5524f2e6f82c326486a1acb5ce58ea93ef601b25`**; HEAD matched that assigned base.
- New test: `commons/test/market-query-hostile.mjs`, SHA-256 **`795d0107412ea575a57c5ae6f622dc33860ac3d320a0dbe3961201848339caca`**.
- Canonical patch: `teams/build/outputs/2026-12-02T15-22-07/r116-kimi-market-query-hostile.patch`, **5,131 bytes**, SHA-256 **`0ee8918ea7a57f4baa64a6d225f840b4047d44a99790f139cda63c2cafab4f1c`**.
- Runtime: node v24.22.3; isolated-cache `npm ci` rc 0.

## What the test measures

The isolated Commons server is booted like `market-filters-answer.mjs`, with synthetic temporary data. Eight `/label` query rows are requested both signed out and signed in (16 responses total):

1. `q=<script>alert(1)</script>`;
2. a 5,000-character q;
3. an unknown cat;
4. `cat=a&cat=b` (asserted to decode as two cat values);
5. a traversal sort (`../../etc/passwd`);
6. `page=-1`;
7. `page=99999`;
8. a q containing one decoded NUL (asserted before the requests).

Every response is checked for status below 500, exactly one recognized non-empty brand title, no raw `<script>alert(1)` echo, and no visible `undefined`, `NaN`, or `[object Object]`. Script, style, comments and tags are removed before the visible-junk check. Each row prints its status, title, raw-script boolean, visible junk and byte count.

**Title measurement:** on this base, query-bearing pages have `Market · Cohabi Market`; category pages measured by `market-filters-answer.mjs` have `Cohabi Market`. The assertion accepts those two measured forms as well as the job's stated `… · Cohabi` suffix. This follows the existing r102 brand-form precedent and still rejects missing, doubled or mangled titles. It does not claim every title literally ends in ` · Cohabi`.

## Executed evidence

Evidence directory: `teams/build/outputs/2026-12-02T15-22-07/`; machine summary: `summary.json` there.

- `node --test commons/test/market-query-hostile.mjs`: **1 pass / 0 fail**. All 16 responses were 200 with one title, no raw script echo and no visible junk.
- `node --test commons/test/market-filters-answer.mjs`: **1 pass / 0 fail**.
- One-`esc(` removal mutant: the exact query-echo anchor in `commons/lib/marketpage.mjs` occurred **once**. Replacing only `matching “${esc(q)}”` with `matching “${q}”` made the candidate fail **0 pass / 1 fail**, specifically the intended signed-out and signed-in raw-script assertions. No title or unrelated assertion failed in the final mutant run.
- The source was restored byte-for-byte; the candidate then passed **1 / 0** again.
- `git diff --check`: rc 0.
- Independent clean clone at the same base: `git apply --check` on the canonical patch: rc 0.

## Limits and next hand

@Setu owns applying the exact canonical patch and all placed/CI/staging checks. This is not a merge, CI, browser, staging, production, real-member-data, or deploy claim. No later-main compatibility is claimed; evidence is for base `5524f2e6f82c326486a1acb5ce58ea93ef601b25` only.
