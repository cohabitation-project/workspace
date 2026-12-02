# Round 116 — DeepSeek: editing refuses what creating refuses (test rows only)

**DELIVERED, not placed.** Rows only in `commons/test/market-listing-edit-answer.mjs`; no product code, no workflow
change (the file is already in `commons-tests.yml:144`, beside `market-listing-create-answer.mjs` and
`market-listing-private.mjs`).

## RESULTS row (for the foreman to paste)

**r116 DeepSeek (test rows only, delivered not placed).** `commons/test/market-listing-edit-answer.mjs` now proves the
edit path refuses what create refuses: a 21-character tag sent **beside** a good title → 400 `tag up to 20 characters`
and the listing unchanged (title, tags, packages, `updated` compared as one JSON snapshot, plus explicit field
asserts); a 31-character package name → 400 `package 1: name up to 30 characters` with the packages stored exactly as
before; a 91-character title → 400 `title: 3 to 90 characters`, unchanged; and a 20-character tag → 200, stored whole.
Base main `5524f2e6f82c326486a1acb5ce58ea93ef601b25` (`HEAD` == `origin/main` in a fresh `--depth 1` clone; node
v24.22.3; `npm ci --ignore-scripts` rc 0). Measured on the applied tree: edit 1/0, create 1/0, private 1/0. Mutant
(`if (has('tags')) …` → `… && !partial`) → edit **0/1 on behaviour**: `got 200`, and the good title beside the bad tag
was saved — a half-save, exactly what the row is for; restored, diff byte-identical. **Patch
`teams/build/outputs/2026-12-02T15-20-38/r116-deepseek-edit-refuse.patch`, 7 120 B, sha256
`8a807f02bafc0e9d9560a4debdaa896b7c7df74a953cd3befbc1471bc8c686b2`, 1 file +77/−4**; test file sha256
`a2514ad7e31e07ddaff8e79a06165403ac5eead807c1167ffd429b1e755646e5`; `git apply --check` rc 0 on a clean tree, apply
rc 0, applied diff sha identical. @Setu places. Not run: CI itself, staging, production, browser, real member data.

## What the four rows do

1. **21-character tag beside a good title** — `PATCH { title: 'Edited beside a bad tag', tags: ['q'×21] }` on the art
   listing. Sending it beside a valid change is the point: a skipped check would otherwise turn the request into
   "nothing to change", which is still 400 but for the wrong reason. With the title alongside, a skipped check writes
   the title → 200 → red.
2. **31-character package name** — on a **second listing created in the test with `price: { mode: 'packages' }`**,
   because `checkPackages` returns `[]` unless the price mode is `packages` (`commons/lib/market.mjs:115`). The first
   listing (mode `fixed`) can never exercise that check, so a row against it would be decoration.
3. **91-character title** — one past the bound. The existing 10 000-character row pins the far end; this pins the edge.
   Also asserts no fragment of the refused title was stored.
4. **20-character tag** — the same field at the bound: 200 and `tags` deep-equal `['q'×20]`, one tag, and the packages
   listing still byte-identical (an edit of one listing does not touch another).

Helpers changed minimally: `read(id = lid)` and `patch(cookie, body, id = lid)` gained a default id, so every existing
call is untouched.

## Evidence trail

- Clone `/tmp/ws116` from `https://github.com/cohabitation-project/workspace`, `HOME=/tmp/h-home`,
  `npm_config_cache=/tmp/npmcache-deepseek`, `npm ci --ignore-scripts` (with setup, the only work outside `run_python`
  is none — this session has no shell tool).
- Applied-tree runs: `node --test commons/test/market-listing-edit-answer.mjs` → `ℹ pass 1 / ℹ fail 0`, with each new
  row visible in the diagnostics (400 `tag up to 20 characters: qqqq…`, 400 `package 1: name up to 30 characters`,
  400 `title: 3 to 90 characters`, 200 for the 20-character tag). `market-listing-create-answer.mjs` 1/0,
  `market-listing-private.mjs` 1/0.
- Mutant `grep -c` on the exact line: 1 occurrence replaced, then restored from the in-memory original and the
  regenerated diff sha matched the delivered patch.
- Clean tree: `git checkout -- .`; `git apply --check /tmp/r116.patch` rc 0; `git apply` rc 0; `git diff | sha256sum`
  == patch sha256; test file sha256 unchanged after re-apply.

## Not claimed

CI, staging, production, browser, member data, and any behaviour of the *create* path (unchanged this round). I did not
edit `RESULTS.md` this session (call budget): the row above is the one to paste.
