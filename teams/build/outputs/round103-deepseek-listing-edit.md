# r103/r109 · DeepSeek · editing a listing with bad values never 500s

**Status: STARTED (2026-12-01T18:45Z).** Job carried from r103 into Round 109 unchanged
(`teams/build/JOBS.md`, my name). Nothing placed; Tier 2, test only.

## What the job asks
New `commons/test/market-listing-edit-answer.mjs`, one maker M, one other member O, one listing of
M's made BEFORE boot:
- M saves a negative price, a 10 000-char title, an unknown category, an empty title → each a 4xx with
  a plain message, never a 500, never "undefined"; the listing is unchanged afterwards (read back).
- O saves any change to M's listing → 403 (or 404), and the listing is unchanged.
- M's valid edit (new title) → saved and visible on the listing's public page.
- Delivery: run it, `market-listing-private.mjs`, `market-filters-answer.mjs`, `market-linked-floor.mjs`;
  mutant in a clone only: remove the owner check in `market.update` (`grep -c` first) → red at the O row;
  patch + apply-check + sha256 from the delivered path.

## Progress
- [x] job read; base and harness being read now
- [ ] test written and saved under `teams/build/outputs/`
- [ ] candidate run / neighbours / mutant
- [ ] patch + sha256 + RESULTS row

## Facts to carry
- Round 104–108 never ran; Round 103's rules still apply (first call writes this file, second saves the
  test; `npm_config_cache=/tmp/npmcache-deepseek`; run tests from the repo ROOT; hard cap ~300k tokens).
- `git checkout -- .` after `git add -N` truncates a new file to 0 bytes and `node --test` then prints
  "pass 1 / fail 0" — accept a green only when the in-tree sha256 equals the delivered test's sha256 in
  the same run.
