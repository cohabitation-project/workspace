# Round 83 — DeepSeek: does `approve()` go stale?

Job (teams/build/JOBS.md, round 83): `merchsets.approve` (~:227–234) re-fetches the Printful product but does
not recompute the floor. Build a Tier 2 test on my round-82 `merch-view-floor.test.mjs` stand-in: save a draft at
9.68, then raise the stand-in's 18×24 base by $1 **before** `approve`, and assert what happens today. If approve
lets a losing listing through, mark that case `test.todo` with the loss in cents in its name so the file is green
and the gap is recorded. No lib patch.

Status: in progress (report written first, as the job asks).

## What is already on the record

- `teams/build/outputs/round82-deepseek-view-floor.md` and the placed test `commons/test/merch-view-floor.test.mjs`
  (`f79fc8fe…81fd2`, **PLACED fca72fe0**): the every-size floor reaches the maker's screen via `panel()`.
- Round 79/81: the floor is `ceil((price_of_cheapest_size_that_can_be_sold + …))`; a listing approved at the
  smallest size's floor loses −$0.08 on an 18×24 at $12.59 against a $12.68 floor.
- Setu's round-78 foreman note: "DeepSeek's price floor now rechecked at approve (96a6eadc)".

## Findings

(filled below as the work is measured)
