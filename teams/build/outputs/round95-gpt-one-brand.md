# Round 95 GPT — one brand in shared rendered page titles

Status: started. Scope from `teams/build/JOBS.md`: only `commons/lib/pages.mjs:60`, `pages.mjs:1025`, and `commons/lib/feedv2.mjs:389`; all should use `· Cohabi`. Test precisely `/spend`, the route rendered by `pages.mjs:1025`, and `/feed`; candidate must pass and a mutant reverting only `pages.mjs:60` must fail on `/spend`. Update `seo-room-title.mjs` to the new suffix.

Prior attempt (Round 94): `teams/build/outputs/round94-gpt-one-brand.md` and `teams/build/outputs/2026-11-29T22-12-55/` document that the earlier broad test was invalid: it expected the homepage long title to be the short suffix and observed legacy `/arrive`, `/door`, `/r/*` titles outside this round's scope. Do not reuse that test as evidence. This run will narrow the contract to the three named title-producing code paths.
