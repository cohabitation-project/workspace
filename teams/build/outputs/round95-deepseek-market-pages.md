# r95 DeepSeek — every market page answers (Tier 2, test only) — STARTED

Started 2026-11-30 ~00:25Z. Job from `teams/build/JOBS.md`, round 95:

> Test `market-pages-answer.mjs` (member-links fixture): signed out AND signed in as a member with one
> listing, each of `/label`, `/market` (expect 301 → /label), `/orders`, `/spend`, `/label/releases`, the
> listing's own page, and its merch studio page (find the route with grep, slice by line) returns 2xx/3xx
> with `final=page`, no 5xx, and no visible "undefined"/"NaN"/"[object Object]" in the body. Mutant
> `MUTANT_BREAK_LISTING=1` (point the listing id at a missing one) → red on exactly that row.

Order of work this session, as the job sets it:
1. this file;
2. two record repairs (r94 RESULTS row; the `/logout` probe lines into the r93 report) — one call each;
3. the test, the run, the mutant, the neighbours;
4. finish().

Status: **started**. Nothing measured yet. Numbers go below when they exist, and nothing here is a claim
until it does.
