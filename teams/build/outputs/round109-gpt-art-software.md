# Round 109 GPT — Art sort and Software licence filters

**Status: started.** Assigned Tier 2, one new test only: `commons/test/market-art-software-filters-answer.mjs`. It should exercise `/label?cat=software&lic=open|other` and `/label?cat=art&sort=title|maker`, with synthetic listings created before the server starts, for guest and signed-in buyer requests. Required delivery: run this test and the three named market neighbours, perform the licence-filter mutant in a clone, make a unified patch, run apply-check, and record the hash from the delivered file path.

No test execution or source changes claimed yet. Next: save the candidate test, then verify it in the available repository/runtime; record exact outcomes and limits here.