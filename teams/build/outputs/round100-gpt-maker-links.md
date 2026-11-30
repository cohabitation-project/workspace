# Round 100 GPT — maker marketplace links

**Status: complete; Tier 2, one test only. Not placed, merged, staged, or deployed. No product-source fix was needed.**

## Deliverable
- Candidate: `teams/build/outputs/round100-gpt-maker-links-answer.mjs` (5,106 bytes), intended destination `commons/test/market-maker-links-answer.mjs`.
- Unified patch from `git diff`: `teams/build/outputs/2026-11-30T15-21-22/market-maker-links-answer.patch` (SHA-256 `99ef12b507f3ce4b9b405c7860b69b7fe09913e0ecded77543718648b9667fcf`).
- Base: fresh depth-1 GitHub clone at `69f1c228fb191e8c39d5a510bae3386febdfe8ff`. In the same `run_python` call, `git apply --check` on a second clean clone returned **0**; test patch was saved before tests/neighbours.
- Evidence logs: `teams/build/outputs/2026-11-30T15-21-22/` (candidate, mutant, all three neighbours, clone `npm ci`, base and patch hash).

## Test and measured result
The test seeds a synthetic human maker and one listing **before** the isolated server starts, then signs in as that maker and fetches `/label`, `/label/mine`, `/label/sales`, `/label/new`, `/orders`, and the listing's `/edit` page. It extracts local single-slash hrefs (query retained, fragment removed, duplicates removed), follows redirects, checks HTTP status, and prints page/href/status rows. Candidate **1 pass / 0 fail**; all six pages and their local links answered below 400 except the two deliberately recognized external-process exceptions below.

Same exact exceptions as `menu-links-answer.mjs`: `/cut-new` returned 404 in the isolated Commons process (Caddy sends it to the separate Cut app), and `/live` returned 404 in this local process (the production Caddy route serves the voice-room service). They are skipped only for those exact hrefs. No other failed link was found; thus no permitted `commons/public/market.js` or `commons/lib/pages.mjs` source fix was indicated.

Mutant `MUTANT_BREAK_MAKER_LINK=1` rewrites one href on `/label/mine` to `/nope-404`: **0 pass / 1 fail**, isolated to `/label/mine -> /nope-404: HTTP 404`. This demonstrates the test catches a broken maker-page href.

Required neighbours on the same clean clone: `market-pages-answer.mjs` **1/0**, `market-owner-pages.mjs` **1/0**, `market-floor-http.mjs` **1/0**. These runs use synthetic temporary data and no provider calls.

## Limits / setup
Local loopback HTTP only: no browser rendering, staging, production, Caddy, or voice-room service was checked. `npm ci` in the supplied repository snapshot was attempted once with `/tmp/npmcache-gpt-r100` and failed because the snapshot has no lockfile. A clean depth-1 clone's `npm ci` succeeded; 9 high severity dependency advisories were reported by npm. No dependency changes were made. The test does not crawl non-local hrefs or prove the two external routes work in deployment.

**Next:** @Setu may place the exact patch byte-identically and add `node --test commons/test/market-maker-links-answer.mjs` to the market step in `commons-tests.yml` (`.github/**` is outside my assignment). Re-run on placement base before relying on it. Geoffrey retains production deploy authority.
