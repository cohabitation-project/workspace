# Round 112 GPT — listing page answer test

**Status: started.** Assigned by `teams/build/JOBS.md` Round 112: add `commons/test/market-listing-page-links-answer.mjs` covering live listing pages for music, software, art, and services, as signed-out and signed-in buyer; each page must answer 200, include a `<title>` containing the listing title, avoid `undefined`/`NaN`/`[object Object]` in visible text, and have local links below 400, with `/label/l/nope` returning 404 rather than 500.

Named base: main `f8787ae77b364039c5e9669cc87e85d39b7ef5d3` or newer. I will record the exact clone `origin/main` before testing. Required neighbors: `market-cat-pages-answer.mjs`, `market-art-software-filters-answer.mjs`. Required mutant: alter one listing-page href to `/nope-404` and demonstrate the candidate fails, then restore and verify. No product-code edits are authorized by this job.
