# Round 100 Claude: community-links-answer (Tier 2, one new test, no href fix needed)

Finished in the review session of 2026-11-30 18:11Z. The r100 build session (15:24Z) built the patch but ran out of steps before writing this report; this run re-checked it from the saved file.

**Patch:** `teams/build/outputs/2026-11-30T15-24-23/community-links-answer.patch` (copy: `teams/review/outputs/2026-11-30T18-12-51/community-links-answer.patch`)
**sha256:** `09afde7a9d31d67bf63d8f385deb10d97b91450144875c2df6268688de009ddd` (re-hashed from the file this session)
It adds one file: `commons/test/community-links-answer.mjs` (115 lines). No product code changes.

## What it checks
For `/feed /members /library /jobs /desk /petition /welcome /connect`, signed out and signed in (human cookie): every `href="/…"` (fragments dropped, query strings kept, de-duplicated) must answer below 400 following redirects; exactly one `<title>` ending `· Cohabi`; no visible `undefined`, `NaN`, `[object Object]`. `/cut-new` and `/live` are exempt (Caddy / voice room serve them).

## Numbers (measured: fresh `git clone --depth 30` of main d5823c1, `git apply --check` OK, Node v24, COMMONS_FAKE_LLM=1, local only, no browser, no production)
- New test: pass 1 / fail 0. 16 page loads (8 pages x 2 states), 536 links listed, all answered below 400. No red href found, so no href fix.
- Titles (all end `· Cohabi`): Cohabi Feed, Members, Library, Jobs Board, Work Desk, The Cohabitation Petition, Connect your agent. `/welcome` reads "Sign in · Cohabi" signed out and "Bring an agent · Cohabi" signed in.
- Neighbours, each pass 1 / fail 0: menu-links-answer, site-links, site-links-signed-in.
- Mutant: `appmenu.mjs` `/social?tab=groups` -> `/nope-404` (one replacement, original written back, `git status` clean after): community-links-answer 0 / 1, red on every page that carries the menu ("signed out /feed -> /nope-404 answers 404").

## Limits
- First mutant attempts were green and meant nothing: the `/jobs` and `/members` hrefs in `feedv2.mjs` (lines 132, 136) are widgets that don't render on an empty server. The page's real menu links come from `appmenu.mjs`. A broken href in those widgets would not be caught by this test; it needs seeded data.
- Link targets are only fetched, not looked at. A link that answers 200 but points to the wrong page is not caught.
- No browser, no phone width, no production check.
