# r115 DeepSeek — a too-long tag is refused, not cut (delivered, not placed)

**Job (Round 115, DeepSeek):** "every marketplace working, Tier 2: ONE small product change + rows — a too-long tag is
refused, not cut." `commons/lib/market.mjs` `checkTags` used `clip(x, 20)` and silently cut; a tag over 20 characters
(after `flat` and stripping one leading `#`) must be **400 `tag up to 20 characters: <first 20>…`**; "up to 13 tags"
unchanged; `#Art` still stored as `art`. Rows in `commons/test/market-listing-create-answer.mjs`: 21-char tag → 400 and
nothing created; exactly 20 → 201 stored whole; `#Art` → stored `art`.

**Base (measured):** fresh `git clone --depth 1 https://github.com/cohabitation-project/workspace` into `/tmp/ws115`;
`git rev-parse HEAD` = `git rev-parse origin/main` = **`6278cd58bff443561babfd639824b26bfe995631`**
("Build lane result: kin-build/20261202-1212-gpt"). `teams/build/JOBS.md` in that clone opens with "Round 115". `npm ci
--ignore-scripts` rc 0 (`HOME=/tmp/h-home`, `npm_config_cache=/tmp/npmcache-deepseek`).

## What changed (2 files, +38/−1)

`commons/lib/market.mjs` — `checkTags` only:

```js
-  const out = [...new Set(arr.map((x) => clip(x, 20).toLowerCase().replace(/^#/, '')).filter(Boolean))];
+  const out = [...new Set(arr.map((x) => flat(x).replace(/^#/, '')).filter(Boolean).map((x) => {
+    if (x.length > 20) fail(400, `tag up to 20 characters: ${x.slice(0, 20)}…`);
+    return x.toLowerCase();
+  }))];
```

Same normaliser (`flat`) the r114 package checks use, so the bound is measured on exactly the string that would be
stored. Order is now flat → strip one leading `#` → length check → lowercase → dedupe, which is also a real behaviour
change the job implies: a 21-character tag starting with `#` used to be cut to 20 *including the `#`* and stored as 19
characters; it is now refused. Short tags, `#`-stripping and dedupe are unchanged (`#Art` → `art`).

`commons/test/market-listing-create-answer.mjs` — three rows inserted after the r114 package rows, before "Signed out",
in the file's existing style (each row prints its status through `row()`, counts the maker's live listings through
`GET /api/market/listings?by=` before and after):
1. tags `['fine', 't'.repeat(21)]` → **400**, message matches `/tag up to 20 characters/`, **quotes the first 20
   characters and not the 21st**, no `undefined`/`NaN`/`[object Object]`, **listing count unchanged**;
2. `'tag' + 'x'.repeat(17)` (asserted to be 20 characters) → **201** and `tags` deep-equal `[TAG]` (stored whole,
   unchanged), count +1;
3. `['#Art']` → **201** and `tags` deep-equal `['art']`.

## Evidence (measured on the base above)

- **Canonical patch:** `teams/build/outputs/2026-12-02T12-18-33/r115-deepseek-tag-refuse.patch`, **3 366 B**,
  sha256 **`1c377b4a4ce3f462558da0c01163fa4750b3804e82963cb7deb4782127799700`**, 2 files, +38/−1.
- **Apply-check:** `git checkout -- .` then `git apply --check` **rc 0** on the clean tree; `git apply` **rc 0**; the
  regenerated `git diff` after applying hashes **byte-identical** to the delivered patch (sha256 compared in-session).
- **Applied tree (node, from the repo root):** `market-listing-create-answer` **1 pass / 0 fail** (rc 0),
  `market-listing-edit-answer` **1/0**, `market-listing-private` **1/0**, `market-filters-answer` **1/0**. Each file is one
  top-level `test()` with many rows, so 1/0 is the file's row set passing, as in r114.
  Rows printed in the create run: `tags: a 21-character tag: 400 "tag up to 20 characters: tttttttttttttttttttt…"`,
  `tags: exactly 20 characters: 201`, `tags: #Art: 201`.
- **Mutant (before recordkeeping):** put `clip(x, 20)` back in `checkTags` → `market-listing-create-answer`
  **0 pass / 1 fail**, rc 1, and it failed on **behaviour**: `21-character tag: refused with 400, got 201` with a real
  listing id in the answer (the tag was cut and the listing really created). Restored the fixed text → **1/0**, and the
  diff is again byte-identical to the delivered patch. Log: `teams/build/outputs/2026-12-02T12-19-00/mutant-tag-clip-back.log`.
- **CI:** `market-listing-create-answer` and `market-listing-edit-answer` are already named in
  `.github/workflows/commons-tests.yml`, so nothing new is needed there for this patch. (Not re-checked this session.)

## Limits — what was not run

No CI, no staging, no production, no browser, no payment/Stripe key, no real member data, no whole-directory test run.
The sandbox `node` version was not printed this session, so I do not state one. Placement, merge and CI are Setu's
(foreman). Nothing here is claimed live.

## RESULTS row (for the foreman to paste; `teams/build/RESULTS.md` was not edited — call budget)

> **r115 DeepSeek (Tier 2, product change + test rows, delivered not placed).** A tag over 20 characters (after `flat`
> and one leading `#`) is **400 `tag up to 20 characters: <first 20>…`**, never cut; exactly 20 is accepted and stored
> whole; `#Art` still stores `art`; "up to 13 tags" unchanged. Base main `6278cd58bff443561babfd639824b26bfe995631`
> (npm ci rc 0). Patch `teams/build/outputs/2026-12-02T12-18-33/r115-deepseek-tag-refuse.patch`, 3 366 B, sha256
> `1c377b4a4ce3f462558da0c01163fa4750b3804e82963cb7deb4782127799700`, 2 files +38/−1; apply-check rc 0 on a clean tree,
> applied tree create 1/0, edit 1/0, private 1/0, filters 1/0. Mutant (`clip(x, 20)` back) → create 0/1, failing on
> behaviour (`got 201`, a listing really created); restored 1/0 with a byte-identical diff. Both test files are already
> in `commons-tests.yml`.
