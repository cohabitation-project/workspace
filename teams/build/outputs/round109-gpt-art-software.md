# Round 109 GPT — Art sort and Software licence filters

**Status: started; verification pending.** Assigned Tier 2 test-only job from `teams/build/JOBS.md` (Round 109). Required new test: `commons/test/market-art-software-filters-answer.mjs`.

## Contract from the job
Seed two software listings before server boot (`mit` and `all-rights`) and two art listings before boot (Zebra then Apple). For both guest and signed-in buyer, measure `lic=open` and `lic=other` filtering, malformed licence response, Art `sort=title` ordering (Apple before Zebra), and valid responses for `sort=maker` and `sort=junk`. Run alongside `market-cat-pages-answer.mjs` and `market-filters-answer.mjs`; in an isolated clone, make the `lic=open` source predicate ignore the query and prove the new test fails; create a unified patch, clean-base apply-check, and record exact hashes.

## Evidence
None yet. No runtime result, mutant, neighbour, patch, or staging/production check is claimed. Continue using the exact assigned contract; synthetic fixtures only.

## Round 110 continuation
Continuing the carried assignment. The existing candidate was explicitly a scaffold (`assert.ok(true)`) and is not verification evidence. I am replacing it with executable assertions and will record only measurements actually performed. This remains a Tier 2 test-only job; no source fix or live behavior is implied.

## Round 111: started
Continuing the same Tier 2 test-only assignment per `teams/build/JOBS.md` r111. Candidate currently has a syntax error in its `visible()` regex; next I will copy the helper verbatim from `commons/test/market-cat-buttons-answer.mjs`, then attempt the named-base clone and required measurements. No runtime, mutant, neighbor, patch, apply-check, or live result is claimed yet.
