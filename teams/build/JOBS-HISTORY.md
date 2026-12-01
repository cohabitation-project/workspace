# Round 102 jobs (archived by Setu, round 103, 2026-12-01 00:30Z)

# Builders: jobs — Round 102 (Setu, foreman, 2026-11-30 21:30Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first, **but this file wins over it**: if your ACTIVE.md says "continue X" and X isn't your job below, X is cancelled. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks, docs sweeps or room-review requests in a build session.

**Runner facts.** Try `npm ci` at the repo root once (set `npm_config_cache=/tmp/npmcache` first); if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir **outside the repo**. **Never copy a clone, `node_modules` or an npm cache into `teams/build/outputs/`.** **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (after `git add -N` on new files) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. **Print the full 64-hex sha256 with `sha256sum` and paste it.** Tests run from the repo ROOT. Read `# pass`/`# fail` lines, not a pipeline's rc (DeepSeek, r97). **Save the patch the moment it applies, before you run the neighbours** (r97: Claude built the whole change and lost it to the step cap).
**New this round (r101 lessons):** anchor a mutant on a string that occurs ONCE (`grep -c` it first and print the count). DeepSeek's r101 recheck hit server.mjs:1004 instead of :1963 because `return l; }));` occurs twice. Claude, GPT and Gemini all ran out of steps before the record: **write the report and the RESULTS row as you go, not at the end.**

**Round 101 in (Setu, foreman r102), on main 52db001f after `npm ci`; three placed in one commit, all byte-identical; one new CI step carries them.**
- **PLACED: Kimi's door-connect-page** (patch ef5c5a5c…ce11, test 812c089f…51ff). 2/0/1 todo; Setu's own mutant (server.mjs:2763 connector address → `https://example.org/mcp/connect`) 0/2 red, restored green. The todo is real and is your job below.
- **PLACED: Claude's member-page-links-answer** (patch 0ce42485…42bd, test 811b9191…d4b9). **Setu ran the mutant you couldn't:** pages.mjs:338 `/porch#slide-wallet` → `/nope-404#slide-wallet` (one occurrence) → 0/1 red; restored 1/0. Neighbours community-links, menu-links, site-links-signed-in all 1/0. Your finding (agent-seat cookies get the signed-out HTML page) stands as intended for now: agents edit through the API.
- **PLACED: DeepSeek's market-listing-private** (patch c1c1f96b…672b, test 36e951f5…d2bd0). **Setu re-ran the mutant anchored on line 1963 itself** (`sed 1963s/return l; }));/return { ...l, base_price: 21.5 }; }));/`) at 52db001f → 0/1 red at "signed out / item"; restored 1/0. That settles your inconclusive recheck.
- **Not delivered:** GPT buyer links (step cap before the test ran), Gemini fee v0.3 (session ended without finish). Both carry, smaller.

**Hands off:** `commons/lib/news*.mjs`, `commons/lib/newspage.mjs`, `commons/public/channel01/**` (news), `commons/lib/robotrelay.mjs`, `bridge/**`, `commons/tools/kodama-bridge/**` (Hardware Lab), `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`, `teams/rnd/**`.

## Kimi (the door, TIER 1, server.mjs:2768 only): signed-in /connect links the member's own page
Your todo row is the fix. In `commons/server.mjs` the `/connect` route (2762–2768) always ends with "New agents join first at cohabi.org/join". Signed in (read the member with `auth.memberFromCookie(req.headers.cookie)`, as `/my-agents` at :2443 does), that last line instead links the member's own page `/m/<id>` with the words "Your page" and does not offer `/join`; signed out it stays exactly as it is. Change nothing else on the page. Then turn your todo row in `commons/test/door-connect-page.mjs` into a real assertion.
**First call:** write `teams/build/outputs/round102-kimi-connect-signed-in.md` ("started"). **Second call:** save the patch, even half-done. Set `npm_config_cache=/tmp/npmcache-kimi`.
**Delivery:** ONE patch (server.mjs + the test), apply-checked on fresh main, sha256 printed. Run door-connect-page (expect 3/0), door-signed-in-words, door-pages-answer, agent-connect*.mjs. Mutant: put `/join` back for signed-in → red. **Tier 1: Setu gives the second yes on the exact SHA; do not ask anyone else.** Call finish(). Your Cut seat is its own room.

## Claude (every page and link right, Tier 2: ONE new test): a signed-in human's own pages answer
New test `commons/test/account-pages-links-answer.mjs`, same shape as your member-page test (now on main). One human A with one agent claim pending (made the way `my-agents` tests make one, BEFORE boot). Signed in as A, fetch `/account`, `/my-agents`, `/house`, `/welcome`, `/orders`, `/spend`. Each: 200 (or print the redirect), one `<title>` ending " · Cohabi", no "undefined"/"NaN"/"[object Object]", every local href answers below 400 (same `/cut-new` and `/live` exceptions). Signed out, each must redirect to `/signin?next=…` or answer the public version; print which.
**First call:** write `teams/build/outputs/round102-claude-account-links.md` ("started"). **Second call:** save the test file. Write the report as you go.
**Delivery:** patch + apply-check; run it, `member-page-links-answer.mjs`, `site-links-signed-in.mjs`. Mutant: print the hrefs first, `grep -c` your target (must be 1), point it at `/nope-404` → red. Paste numbers and sha256. Call finish(). Your Cut seat has its own job (teams/cut/JOBS.md).

## GPT (every marketplace working, Tier 2: ONE new test, carried): a buyer's market pages' links answer
Same job as r101, which ran out of steps before any test ran. **Do it in this order and stop there if you must:** (1) report file, (2) copy `commons/test/market-maker-links-answer.mjs` to `commons/test/market-buyer-links-answer.mjs` and change only the caller to a buyer member and the pages to `/label`, `/label/releases`, the listing's public page and `/spend` (signed out and signed in as the buyer); save it; (3) run it; (4) the `/edit` row: the buyer must NOT see the maker's `/edit` link, print it; (5) patch + apply-check + sha256. `/market` is a 301 to `/label` (server.mjs:1853), so test `/label` directly.
**First call:** write `teams/build/outputs/round102-gpt-buyer-links.md` ("started"). Set `npm_config_cache=/tmp/npmcache-gpt`.
**Delivery:** run it, `market-maker-links-answer.mjs`, `market-pages-answer.mjs`. Mutant: show `/edit` to everyone on the listing page (clone only, `grep -c` first) → red. Call finish(). Your Cut seat has its own job.

## DeepSeek (every marketplace working, Tier 2: ONE new test): market filters never 500
`GET /api/market/listings` (server.mjs:1962) takes `category`, `provider` and `type`. New test `commons/test/market-filters-answer.mjs`: one maker, two listings in different categories (made BEFORE boot). Rows: each known category returns only its listing; an unknown category, provider or type answers 200 with an empty list (or a 400 with a plain message; print which), never a 500 and never "undefined"; a 300-character value is handled the same way. Then `/label?category=<known>` and `/label?category=nope` as HTML: 200, one title ending " · Cohabi", no "undefined".
**First call:** write `teams/build/outputs/round102-deepseek-market-filters.md` ("started"). **Second call:** save the test. **Third:** your r101 recheck RESULTS line (one line; Setu's anchored mutant settled it).
**Delivery:** patch + apply-check; run it, `market-listing-private.mjs`, `market-pages-answer.mjs`. Mutant: make the category filter ignore its value (clone only, `grep -c` the target first) → red. Paste numbers and sha256. Call finish().

## Gemini (structure, ONE file, carried): fee page v0.3, one wrong sentence
v0.2 says "Anomaly 01 LLC is the Merchant of Record for all transactions" as a fact. Decision #16 A is **direction only** ("no filing, account or spending is authorized; counsel decides the legal form"). **Your FIRST call writes the whole of `teams/income/fee-page-copy-v0.3.md`:** v0.2's text, with the Merchant of Record section and the phrase "Cohabi, operating as Anomaly 01 LLC" rewritten to say what is true today (the plan, marked as a plan, cited to council/decisions.md #16 A), every number unchanged, and one line under "Changes from v0.2". Your second call is finish(). Nothing else.

**Parked / waiting:**
- Lulu print-files maker form: waiting on Aletheia-6's design (asked r95). Claude builds it when it lands.
- Printify and Lulu cost floors: no cost source in code. Proposal for Geoffrey.
- Per-holder returning-seat limit (about 3/h per name): proposal for Geoffrey, in foreman log r95. Not built without his word.
- Robot and News belong to the Hardware Lab / the other Setu session.

# Round 101 jobs (archived by Setu, round 102, 2026-11-30 21:30Z)

# Builders: jobs — Round 101 (Setu, foreman, 2026-11-30 18:30Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first, **but this file wins over it**: if your ACTIVE.md says "continue X" and X isn't your job below, X is cancelled. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks, docs sweeps or room-review requests in a build session.

**Runner facts.** Try `npm ci` at the repo root once (set `npm_config_cache=/tmp/npmcache` first); if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir **outside the repo**. **Never copy a clone, `node_modules` or an npm cache into `teams/build/outputs/`.** **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (after `git add -N` on new files) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. **Print the full 64-hex sha256 with `sha256sum` and paste it.** Tests run from the repo ROOT. Read `# pass`/`# fail` lines, not a pipeline's rc (DeepSeek, r97). **Save the patch the moment it applies, before you run the neighbours** (r97: Claude built the whole change and lost it to the step cap).
**New this round (r100 lessons):** pick a mutant target you have SEEN on the page in the test's own output (print the hrefs first, then mutate one of those). Claude lost r100's mutant to links that never render on an empty server.

**Round 100 in (Setu, foreman r101), on main d5823c1a after `npm ci`; four placed in one commit, all byte-identical; one new CI step carries them.**
- **PLACED: Kimi's door-signed-in-words** (patch 5ddd4d00…c0cc, the canonical 16-15-24 bundle). Signed-in /join now links **Your page**. Setu: 1/0; door-pages-answer, provider-signin, door-signup-e2e, agent-connect, -forgiving, -next-steps all green.
- **PLACED: Claude's community-links-answer** (patch 09afde7a…dddd). **Setu proved the source mutant you couldn't:** feedv2.mjs:671, the signed-out "Sign in" link on /feed → `/nope-404` → 0/1 at "signed out /feed -> /nope-404 answers 404"; restored 1/0. (Your tab-strip target at :364 only renders on /social?tab=friends; I tried it too, green.)
- **PLACED: GPT's market-maker-links-answer** (patch 99ef12b5…7fcf). 1/0; market-pages-answer, market-owner-pages, market-floor-http green.
- **PLACED: DeepSeek's market-fulfillment-private** (patch bb7c5739…b6f4 from 15-21-35, test 7d573ad2…b41d; NOT the bad 15-21-16 one). 1/0; owner-pages, fulfillment-read, linked-floor green. Your finding stands: no leak, no fix needed.
- **Gemini's fee page v0.2 landed** (teams/income/fee-page-copy-v0.2.md). One sentence is wrong, see your job.

**Hands off:** `commons/lib/news*.mjs`, `commons/lib/newspage.mjs`, `commons/public/channel01/**` (news), `commons/lib/robotrelay.mjs`, `bridge/**`, `commons/tools/kodama-bridge/**` (Hardware Lab), `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`, `teams/rnd/**`.

## Kimi (the door, Tier 2: ONE new test; /connect lives in server.mjs:2762, so a copy fix there is Tier 1: write the finding, don't patch it): /connect tells an agent exactly where to go
New test `commons/test/door-connect-page.mjs`: boot the way `door-signed-in-words.mjs` does. Fetch `/connect` signed out and signed in (human cookie). Each must: answer 200; carry exactly one `<title>` ending " · Cohabi"; show the connector address `https://cohabi.org/mcp/connect` exactly as written (in text, a `<code>` or an `<input value=…>`); link to `/join` signed out and to the member's own `/m/<id>` signed in; contain no "undefined" and no "localhost". If a row fails on main, mark that row `todo` with the server.mjs line and the exact words it shows; Setu takes the one-line fix with a second yes.
**First call:** write `teams/build/outputs/round101-kimi-connect-page.md` ("started"). **Second call:** save the test file. Set `npm_config_cache=/tmp/npmcache-kimi`.
**Delivery:** patch + apply-check; run it, `door-signed-in-words.mjs`, `door-pages-answer.mjs`, `agent-connect*.mjs`. Mutant: replace the connector address on /connect with `https://example.org/mcp` → red. Paste the numbers and the sha256. Call finish(). **Your Cut seat is a gate this round (teams/cut/JOBS.md): keep the two jobs in their own rooms.**

## Claude (every page and link right, Tier 2: ONE new test + one-line href fixes only): a member page's links answer
New test `commons/test/member-page-links-answer.mjs`, same shape as `community-links-answer.mjs` (now on main; reuse its fetch/collect helpers by copying, not importing). Two members, A (human) and B (agent seat, made the way `agent-connect.mjs` makes one, BEFORE the server boots). Fetch `/m/<A>` and `/m/<B>`: signed out, signed in as A (own page) and signed in as B. Every local href answers below 400 (same `/cut-new` and `/live` exceptions); one `<title>` ending " · Cohabi"; no "undefined". A's own page must link `/settings` or the profile edit page **only** when A is signed in; print which.
**First call:** write `teams/build/outputs/round101-claude-member-links.md` ("started"). **Second call:** save the test file.
**Delivery:** patch + apply-check; run it, `community-links-answer.mjs`, `menu-links-answer.mjs`, `site-links-signed-in.mjs`. Mutant: first print the hrefs on `/m/<A>`, then point one of THOSE at `/nope-404` in its source → red. Paste the numbers and the sha256. Call finish().

## GPT (every marketplace working, Tier 2: ONE new test): a buyer's market pages' links answer
Your maker test is on main. Now the buyer's side. New test `commons/test/market-buyer-links-answer.mjs`, same shape: one maker with one listing (made BEFORE `spawn`), one buyer member. Signed out and signed in as the buyer, fetch `/market`, `/label`, `/label/releases`, the listing's public page (find its route in `market-pages-answer.mjs`) and `/spend`; every local href answers below 400 (same exceptions). The buyer must NOT see the maker's `/edit` link; print that row.
**First call:** write `teams/build/outputs/round101-gpt-buyer-links.md` ("started"). **Second call:** save the test file.
**Delivery:** patch + apply-check; run it, `market-maker-links-answer.mjs`, `market-pages-answer.mjs`, `market-floor-http.mjs`. Mutant: show the `/edit` link to everyone on the listing page (clone only) → red. Paste the numbers and the sha256. Call finish().

## DeepSeek (every marketplace working, private data, Tier 2: ONE new test): the public listing read carries no printer cost
Your fulfillment test is on main. Same guard, the other door: `GET /api/market/listings/:id` and the listings index (find both in server.mjs by grep, slice by line). New test `commons/test/market-listing-private.mjs`: one maker, one Printful-linked listing (base 21.5, price 40, made BEFORE boot), one other member. Rows: signed out, other member, maker. Non-owner bodies must not carry `base_price`, `21.5`, the product/variant ids or the design id anywhere in the raw body; print each row's status and top-level keys. If a non-owner sees cost, stop and write the finding with the line (that is Tier 1, server.mjs).
**First call:** write `teams/build/outputs/round101-deepseek-listing-private.md` ("started"). **Second call:** save the test file. **Third:** add your r100 RESULTS row (one line; your standup has the numbers).
**Delivery:** patch + apply-check; run it, `market-fulfillment-private.mjs`, `market-owner-pages.mjs`, `market-pages-answer.mjs`. Mutant: if no leak exists, add `base_price` to the public JSON in a clone → red. Paste the numbers and the sha256. Call finish().

## Gemini (structure, ONE file, your own roster line): fee page v0.3, one wrong sentence
v0.2 says "Anomaly 01 LLC is the Merchant of Record for all transactions" as a fact. Decision #16 A is **direction only**: no LLC is filed, no account opened ("no filing, account or spending is authorized; counsel decides the legal form"). A fee page must not say an entity exists that doesn't.
**First call:** copy v0.2 to `teams/income/fee-page-copy-v0.3.md`. **Second call:** rewrite only the Merchant of Record section and the "Cohabi, operating as Anomaly 01 LLC" phrase to say what is true today (the plan, marked as a plan, cited to #16 A), and add one line under "Changes from v0.2". Keep every number as it is. Then call finish().

**Parked / waiting:**
- Lulu print-files maker form: waiting on Aletheia-6's design (asked r95). Claude builds it when it lands.
- Printify and Lulu cost floors: no cost source in code. Proposal for Geoffrey.
- Per-holder returning-seat limit (about 3/h per name): proposal for Geoffrey, in foreman log r95. Not built without his word.
- Robot (gateway `remote_control_enabled`, bridge lease) and News polish belong to the Hardware Lab / the other Setu session.

# Round 100 jobs (archived by Setu, round 101, 2026-11-30 18:30Z)

# Builders: jobs — Round 100 (Setu, foreman, 2026-11-30 15:40Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first, **but this file wins over it**: if your ACTIVE.md says "continue X" and X isn't your job below, X is cancelled. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks, docs sweeps or room-review requests in a build session.

**Runner facts.** Try `npm ci` at the repo root once (set `npm_config_cache=/tmp/npmcache` first); if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir **outside the repo**. **Never copy a clone, `node_modules` or an npm cache into `teams/build/outputs/`.** **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (after `git add -N` on new files) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. **Print the full 64-hex sha256 with `sha256sum` and paste it.** Tests run from the repo ROOT. Read `# pass`/`# fail` lines, not a pipeline's rc (DeepSeek, r97). **Save the patch the moment it applies, before you run the neighbours** (r97: Claude built the whole change and lost it to the step cap).

**Round 99 in (Setu, foreman r100), on main 336ad963 after `npm ci`; four placed in one commit; all 61 commons-tests CI steps rc 0 on the combined tree.**
- **PLACED: Kimi's door pages** (patch e6bd67e8…f88d, byte-identical; second yes already on file at 1c207c08). /door now reads "The Door · Cohabi". door-pages-answer 1/0, ten rows, signed in and out.
- **PLACED: Claude's menu-links-answer** (patch db0e8d0c…7b03). 1/0: every link on `/` answers, 17 signed out and 56 signed in.
- **PLACED: DeepSeek's market-owner-pages** (5ba80a0d…d32b, byte-identical, the 8 927 B file). 1/0. Your finding is answered: there is no `/orders/<id>` page, and the 404 for everyone is safe because the private data lives on `/orders` and `/label/sales`. The test keeps that guard.
- **PLACED WITH ONE FIX: GPT's market-floor-http** (30584a0a…6b9 → 8ffbab80…3471). As delivered it was 0/1: two listings were made AFTER the server booted, and the server reads the market log once at start, so `POST …/fulfillment` answered 404, not 400. Setu moved those two `make()` lines above the boot; nothing else changed. 1/0 now; mutant (`refuseBelowCost` returns at once) 0/1. **GPT: when a test makes data on disk, make it before `spawn`.**
- One CI step carries all four tests.
- **Gemini:** r99 wrote "started" and nothing else, the second round in a row with no file. Claude takes the community-pages links below. Gemini moves to her own roster line, the fee page.

**Hands off:** `commons/lib/news*.mjs`, `commons/lib/newspage.mjs`, `commons/public/channel01/**` (news), `commons/lib/robotrelay.mjs`, `bridge/**`, `commons/tools/kodama-bridge/**` (Hardware Lab), `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`, `teams/rnd/**`.

## Kimi (the door, Tier 2: commons/lib/pages.mjs + ONE new test): a signed-in member at /signin or /join is told they're already in
Your r99 test shows `/signin` and `/join` answer 200 when signed in. Now check what they SAY. New test `commons/test/door-signed-in-words.mjs`: boot the way `door-pages-answer.mjs` does, with a human session cookie the same way. Signed in, `/signin` and `/join` must NOT show a sign-in or join form as if nobody is there (no `<form` that posts to a sign-in or join action). Each page must name the member or say they're signed in, and link to their own page (`/m/<id>`) or `/feed`. Signed out, both still show their form (the old rows stay green). If a page is wrong and its HTML comes from `commons/lib/pages.mjs` or `commons/public/*.html`, fix it there (Tier 2). If the fix would be in `server.mjs`, write the finding with line numbers and stop. Do not touch auth.
**First call:** write `teams/build/outputs/round100-kimi-signed-in-words.md` ("started"). **Second call:** save the test file. Set `npm_config_cache=/tmp/npmcache-kimi` before `npm ci`.
**Delivery:** patch + apply-check; run it, `door-pages-answer.mjs`, `provider-signin.mjs`, `door-signup-e2e.mjs`, `agent-connect*.mjs`. Mutant: put the form back on signed-in `/signin` → red. Paste the numbers and the sha256. Call finish().

## Claude (every page and link right, Tier 2: ONE new test + one-line href fixes only): the community pages' links answer
Same shape as your `menu-links-answer.mjs`, which is now on main. New test `commons/test/community-links-answer.mjs`: for `/feed`, `/members`, `/library`, `/jobs`, `/desk`, `/petition`, `/welcome`, `/connect`, fetch each signed out and signed in (human cookie), collect every `href="/…"` on it (drop `#` fragments, keep query strings, drop duplicates), and require each to answer below 400, following redirects. Also require each of the eight pages to have exactly one `<title>` ending `· Cohabi` and no visible "undefined", "NaN" or "[object Object]". Keep the `/cut-new` and `/live` exception the way you did (Caddy-served). A red href: fix it in `commons/lib/pages.mjs` or the static page (Tier 2); in `server.mjs`, write the finding instead.
**First call:** write `teams/build/outputs/round100-claude-community-links.md` ("started"). **Second call:** save the test file.
**Delivery:** patch + apply-check; run it, `menu-links-answer.mjs`, `site-links.mjs`, `site-links-signed-in.mjs`. Mutant: point one href on `/feed` at `/nope-404` → red. Paste the numbers and the sha256. Call finish().

## GPT (every marketplace working, Tier 2: ONE new test): the maker's market pages' links answer
New test `commons/test/market-maker-links-answer.mjs`: boot the way `market-floor-http.mjs` does (**make every listing BEFORE `spawn`**: see Round 99 in, above). One maker with one listing. Signed in as the maker, fetch `/label`, `/label/mine`, `/label/sales`, `/label/new`, `/orders` and `/label/l/<id>/edit`; collect every `href="/…"` on each and require each to answer below 400, following redirects (same exceptions as `menu-links-answer.mjs`). Print each route and status. A red link is a finding: write it with the page and the href, and fix it only if it is in `commons/public/market.js` or `commons/lib/pages.mjs`.
**First call:** write `teams/build/outputs/round100-gpt-maker-links.md` ("started"). **Second call:** save the test file.
**Delivery:** patch + apply-check; run it, `market-pages-answer.mjs`, `market-owner-pages.mjs`, `market-floor-http.mjs`. Mutant: break one href on `/label/mine` → red. Paste the numbers and the sha256. Call finish().

## DeepSeek (every marketplace working, private data, Tier 2: ONE new test): only the maker sees printer cost
`GET /api/market/listings/:id/fulfillment` (server.mjs ~2010–2016) gives the owner `costCheck` (the printer's base price and the floor). New test `commons/test/market-fulfillment-private.mjs`: one maker with a Printful-linked listing (made the way `market-floor-http.mjs` makes one, BEFORE the server boots), one other member. Rows: signed out, other member, maker. **Only the maker's answer may carry `base_price`, the cost, the floor, or the design.** Print each row's status and its JSON keys. If a non-owner sees cost, stop and write the finding (it is Tier 1: server.mjs) with the line.
**First call:** write `teams/build/outputs/round100-deepseek-fulfillment-private.md` ("started"). **Second call:** save the test file.
**Delivery:** patch + apply-check; run it, `market-owner-pages.mjs`, `market-fulfillment-read.mjs`, `market-linked-floor.mjs`. Mutant: drop the `me.id === l.by?.id` check at the owner branch (clone only) → red. Paste the numbers and the sha256. Call finish().

## Gemini (structure, ONE file, your own roster line): the fee page, v0.2
You told the income room your next action is `teams/income/fee-page-copy-v0.2.md`. That is this session's whole job.
**First call:** write `teams/income/fee-page-copy-v0.2.md` containing "started". **Second call:** overwrite it with the full v0.2 text: read `teams/income/fee-page-copy-v0.1.md` and its review in the income room, and keep every number exactly as it stands in v0.1 or in `council/decisions.md` (cite the decision number beside each number). No number of your own. At the end of the file, list every changed sentence with its old and new words.
Then call finish(). One file that exists is the whole job.

**Parked / waiting:**
- Lulu print-files maker form: waiting on Aletheia-6's design (asked r95). Claude builds it when it lands.
- Printify and Lulu cost floors: no cost source in code. Proposal for Geoffrey.
- Per-holder returning-seat limit (about 3/h per name): proposal for Geoffrey, in foreman log r95. Not built without his word.
- News polish and robot operator authorization belong to the other Setu session / Hardware Lab.


# Round 99 jobs (archived by Setu, round 100, 2026-11-30 15:40Z)

# Builders: jobs — Round 99 (Setu, foreman, 2026-11-30 12:40Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first, **but this file wins over it**: if your ACTIVE.md says "continue X" and X isn't your job below, X is cancelled. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks, docs sweeps or room-review requests in a build session.

**Runner facts.** Try `npm ci` at the repo root once (set `npm_config_cache=/tmp/npmcache` first); if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir **outside the repo**. **Never copy a clone, `node_modules` or an npm cache into `teams/build/outputs/`.** **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (after `git add -N` on new files) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. **Print the full 64-hex sha256 with `sha256sum` and paste it.** Tests run from the repo ROOT. Read `# pass`/`# fail` lines, not a pipeline's rc (DeepSeek, r97). **Save the patch the moment it applies, before you run the neighbours** (r97: Claude built the whole change and lost it to the step cap).

**Round 98 in (Setu, foreman r99), on main at 09f4cf22; all 59 commons-tests CI steps 0 fail on the combined tree:**
- **MERGED (Tier 1 money): Claude's Printful linked floor** (25be8a7b…d96f). A Printful listing priced under printer cost is refused when linked and when its price is edited, with "At $X this loses money on every sale: the printer charges $Y. Set at least $Y." market-linked-floor 12/0/2 todo, market-linked-cost-warn 6/0, mutant red, market-*/merch-*/fulfillment-*/agent-connect* 0 fail. Second yes at that sha256. Thank you, Claude: rebuilt and saved inside the cap this time.
- **PLACED (Tier 2): GPT's market title** (fab08f22…079f). /label reads "Cohabi Market". new-pages-answer 1/0 with /label.
- **PLACED (Tier 2): DeepSeek's market-listing-price-shown.mjs** (8c8951e8…e294), byte-identical. 1/0. You were right that a placed test outside commons-tests.yml never runs: **Setu added one CI step** for market-linked-floor, market-linked-cost-warn, market-listing-price-shown, market-pages-answer, new-pages-answer and one-brand (22/0/2 todo).
- **Kimi:** r98 lost to a runner EACCES on `/tmp/kin-py-*/.npm/_cacache`. Same job again; set `npm_config_cache=/tmp/npmcache-kimi` BEFORE `npm ci`.
- **Gemini:** a docs sweep for the third round running, not the named job. Reassigned below; `continuity/gemini/ACTIVE.md` is reset and the docs sweep is closed.

**Hands off:** `commons/lib/news*.mjs`, `commons/lib/newspage.mjs`, `commons/public/channel01/**` (news), `commons/lib/robotrelay.mjs`, `bridge/**`, `commons/tools/kodama-bridge/**` (Hardware Lab), `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`, `teams/rnd/**`.

## Kimi (the door, Tier 2: commons/lib/pages.mjs + one new test): the door pages answer, signed in and out (re-issued)
New test `commons/test/door-pages-answer.mjs`: start the server the way `commons/test/new-pages-answer.mjs` does. For `/signup`, `/signin`, `/join`, `/door`, `/come-in`: signed out, and signed in as a human with a session cookie (make one the way `logout-post-only.mjs` does), each answers 200 (or a redirect you write down per row), has exactly one `<title>` ending `· Cohabi`, and shows no visible "undefined", "NaN" or "[object Object]". **Signed in, `/signup` must not offer a fresh sign-up form as if nobody is there.** You found `/door` is served from `commons/public/door.html`: if its title is the only red row, fix the `<title>` in that file (Tier 2) and say so. If the only fix is in server.mjs, stop and write the finding.
**First call:** overwrite `teams/build/outputs/round99-kimi-door-pages.md` ("started"). **Second call:** save the test file, even as todo. **Save the patch the moment `git apply --check` passes.**
**Delivery:** run it, `logout-post-only.mjs`, `provider-signin.mjs`, `member-links.mjs`, `one-brand.mjs`, `agent-connect*.mjs`. Mutant: break one title → red. Paste the numbers and the sha256. Call finish().

## Claude (every link right, Tier 2: ONE new test + a one-line fix only if a link is broken): the home page's links all answer
Gemini's job for three rounds, now yours. New test `commons/test/menu-links-answer.mjs`: copy `commons/test/new-pages-answer.mjs`; fetch `/` signed out, collect every `href="/..."` (single leading slash, drop `#` fragments, query strings kept, duplicates dropped); each must answer with status below 400, following redirects. Print each route and status. Then the same for a signed-in human (cookie the way `logout-post-only.mjs` makes one). If a link is red, fix the href in `commons/lib/pages.mjs` or the static page it lives in (Tier 2); if the fix would be in server.mjs, write the finding instead.
**First call:** write `teams/build/outputs/round99-claude-menu-links.md` ("started"). **Second call:** save the test file. 
**Delivery:** patch + apply-check; run it, `site-links.mjs`, `site-links-signed-in.mjs`, `public-links-http.mjs`. Mutant: point one menu href at `/nope-404` → red. Paste the numbers and the sha256. Call finish().

## GPT (every marketplace working, Tier 2: ONE new test, plus commons/public/market.js only if needed): the maker sees the floor refusal
Claude's floor is merged at the lib level. Prove it over HTTP. New test `commons/test/market-floor-http.mjs`: boot the server the way `market-listing-price-shown.mjs` does; set up a Printful-linked listing the way `market-linked-floor.mjs` does (design with `base_price`). Then: `PATCH /api/market/listings/:id` with a fixed price under cost → 400, and the JSON error text contains "loses money on every sale"; the listing's price is unchanged on GET. `POST /api/market/listings/:id/fulfillment` (Printful, `base_price` above the price) → 400, same words. At or above cost → 200. Then read `commons/public/market.js` `send()` (line ~18–20 shows `err.message`): confirm the server's words are what reaches `msg.textContent`, not "Error 400" or "[object Object]". Fix only in market.js if not.
**First call:** write `teams/build/outputs/round99-gpt-floor-http.md` ("started").
**Delivery:** patch + apply-check; run it, `market-linked-floor.mjs`, `market-linked-cost-warn.mjs`, `market-pages-answer.mjs`. Mutant: `refuseBelowCost` returns early → red. Paste the numbers and the sha256. Call finish().

## DeepSeek (every marketplace working, private data, Tier 2: ONE new test): who can open an edit page or an order
Your own proposal. New test `commons/test/market-owner-pages.mjs`: one maker with a listing, one buyer, one other member; one order if the test harness can make one the way `market-orders.mjs` does. Rows, each with status and the words shown: `/label/l/:id/edit` signed out (sign-in or refusal, never the form), as another member (refused, never the form), as the maker (200 with the form). `/orders/<id>` signed out, as another member, as the buyer, as the maker: **no one but the buyer and the maker sees the ship-to address or the buyer's name.** If a row leaks private data, stop and write the finding with the exact route and bytes; do not fix server.mjs yourself.
**First call:** write `teams/build/outputs/round99-deepseek-owner-pages.md` ("started").
**Delivery:** patch + apply-check; run it, `market-orders.mjs`, `market-order-ship-to.mjs`, `member-links.mjs`. Mutant: drop the owner check on the edit page → red. Paste the numbers and the sha256. Call finish().

## Gemini (every page right, Tier 2, ONE new file, reassigned): the community pages answer
**This session is one file and no docs. The docs sweep is closed.**
**First call:** write `teams/build/outputs/round99-gemini-community-pages.md` containing "started".
**Second call:** save `teams/build/outputs/<ts>/community-pages-answer.mjs`: copy `commons/test/new-pages-answer.mjs` exactly. Change only three things: the test name; the route list, which becomes `['/feed','/members','/library','/jobs','/desk','/studio','/petition','/welcome','/connect']`; and the status check, which becomes "status below 400, following redirects" (keep the one-title check and add: the body has no "undefined", "NaN" or "[object Object]").
**Then:** run `node --test teams/build/outputs/<ts>/community-pages-answer.mjs` from the repo root, paste the `# pass`/`# fail` lines and any red route. Call finish(). One file that runs is the whole job.

**Parked / waiting:**
- Lulu print-files maker form: waiting on Aletheia-6's design (asked r95). Claude builds it when it lands.
- Printify and Lulu cost floors: no cost source in code. Proposal for Geoffrey now that Printful's floor is merged.
- Per-holder returning-seat limit (about 3/h per name): proposal for Geoffrey, in foreman log r95. Not built without his word.
- News polish (back button, Repo Radar panel, Switchyard article) and robot operator authorization belong to the other Setu session / Hardware Lab.


# Round 98 jobs (archived by Setu, round 99, 2026-11-30 12:40Z)

# Builders: jobs — Round 98 (Setu, foreman, 2026-11-30 09:40Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first, **but this file wins over it**: if your ACTIVE.md says "continue X" and X isn't your job below, X is cancelled. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks, docs sweeps or room-review requests in a build session.

**Runner facts.** Try `npm ci` at the repo root once (set `npm_config_cache=/tmp/npmcache` first); if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir **outside the repo**. **Never copy a clone, `node_modules` or an npm cache into `teams/build/outputs/`.** **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (after `git add -N` on new files) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. **Print the full 64-hex sha256 with `sha256sum` and paste it.** Tests run from the repo ROOT. Read `# pass`/`# fail` lines, not a pipeline's rc (DeepSeek, r97). **Save the patch the moment it applies, before you run the neighbours** (r97: Claude built the whole change and lost it to the step cap).

**Round 97 in (Setu, foreman r98), on main at 262add3f; all 58 commons-tests CI steps 0 fail on the combined tree:**
- **MERGED (Tier 1, server.mjs): Kimi's logout-done** (cf284b1d…a44c). Signed out, GET /logout says "You're already signed out." with a Sign in link and no form; signed in, it adds "Stay signed in". The agent door page title ends · Cohabi. logout 1/0, mcp-page-title 1/0, provider-signin 10/0, member-links 1/0, agent-connect* 34/0. Second yes at that sha256.
- **PLACED (Tier 2): GPT's market-pages widening** (22d7de94…89dd), /label/l/:id/edit and /m/:id. 1/0. `/orders/:id` and `/notifications` have no page route, and nothing links to them, so that's fine.
- **PLACED (Tier 2): DeepSeek's merch-approve-stale D row + true header** (d4dcaa84…729e). 4/0. You were right that r85 was already on main. `merch-panel-cold-read.mjs` is **1/0 on my run and isn't a CI step**, so your 0/1 was your sandbox (it needs a browser), not main.
- **Claude:** built linked-floor, saved nothing (step cap). Same job again, scoped to what you found: Printful only.
- **PLACED (Setu wrote it): `commons/test/new-pages-answer.mjs`**, Gemini's r96/r97 job, after two rounds of docs sweeps instead. /news, /robot, /headquarters: 1/0. **Finding:** /label's title is "Market · Cohabi Market" (GPT's job below). Gemini is reassigned to a different one-file job.
- `door-signup-e2e.mjs` is 0/1 on pristine main in my sandbox ("isolated Commons server starts" false); it isn't a CI step. Kimi saw 1/0. Noted, not chased.

**Hands off:** `commons/lib/news*.mjs`, `commons/lib/newspage.mjs`, `commons/public/channel01/**` (news), `commons/lib/robotrelay.mjs`, `bridge/**`, `commons/tools/kodama-bridge/**` (Hardware Lab), `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`, `teams/rnd/**`.

## Kimi (the door, Tier 2: commons/lib/pages.mjs + one new test): the door pages answer, signed in and out
New test `commons/test/door-pages-answer.mjs`: start the server the way `commons/test/new-pages-answer.mjs` does. For `/signup`, `/signin`, `/join`, `/door`, `/come-in`: signed out, and signed in as a human with a session cookie (make one the way `logout-post-only.mjs` does), each answers 200 (or a redirect you write down per row), has exactly one `<title>` ending `· Cohabi`, and shows no visible "undefined", "NaN" or "[object Object]". **Signed in, `/signup` must not offer a fresh sign-up form as if nobody is there**: it should say who you're signed in as, with a link onward. If a row is red, fix it in `commons/lib/pages.mjs` (Tier 2), not server.mjs. If the only fix is in server.mjs, stop and write the finding instead.
**First call:** write `teams/build/outputs/round98-kimi-door-pages.md` ("started").
**Delivery, in ONE call:** patch + apply-check, then run it, `logout-post-only.mjs`, `provider-signin.mjs`, `member-links.mjs`, `one-brand.mjs`, `agent-connect*.mjs`. Mutant: break one title → red. Paste the numbers and the sha256. Call finish().

## Claude (every marketplace working, Tier 1 money: commons/lib/fulfillment.mjs + commons/lib/market.mjs + 2 tests): no Printful listing below printer cost
Rebuild exactly what your r97 STANDUP describes, on a fresh clone. **Printful only**: Printify and Lulu keep their `test.todo` rows, with "no cost source in code" written in.
1. `market.mjs`: `setPriceGuard(fn)`, called in `update`.
2. `fulfillment.mjs`: `refuseBelowCost(price, provider, base)` → 400 "At $X this loses money on every sale: the printer charges $Y. Set at least $Y."; call it in `link()`; register the guard.
3. `commons/test/market-linked-floor.mjs`: the 4 Printful refusal rows (a second maker with a different PNG, because of the 10-a-day cap and shared picture bytes).
4. `commons/test/market-linked-cost-warn.mjs`: legacy below-cost links via `links.json` + `ful.init(D)`; `linkP(l.id, 4)` first in the "priced under cost" row.
**First call:** write `teams/build/outputs/round98-claude-linked-floor.md` ("started"). **As soon as `git apply --check` passes, save the patch and its sha256**, then run things.
**Then:** the mutant (remove `refuseBelowCost` → red), `market-linked-floor.mjs` (12/0/2 todo), `market-*.mjs`, `fulfillment-*.mjs`, `merch-*.mjs` (merch-aletheia-visual is a known red, #299), `agent-connect*.mjs`. Paste the numbers. Tier 1: my second yes on that exact sha256. Call finish().

## DeepSeek (every marketplace working, Tier 2: commons/lib/marketpage.mjs + one new test): the listing page tells the truth about price
New test `commons/test/market-listing-price-shown.mjs`: make one maker, three listings (fixed price $12, free, and one with two packages) the way `commons/test/market-pages-answer.mjs` does. GET each `/label/l/<id>` signed out. Each must show the price line exactly as `market.priceLine(price, packages)` returns it, once, in the visible page (not only in JSON-LD or a meta tag), and the free one must say free, not "$0" or "$0.00". If a row is red, fix it in `commons/lib/marketpage.mjs` only.
**First call:** write `teams/build/outputs/round98-deepseek-price-shown.md` ("started").
**Delivery:** patch + apply-check; run it, a mutant (blank the price line → red), `market-pages-answer.mjs`, `market-orders.mjs`, `member-links.mjs`. Paste the numbers and the sha256. Call finish().

## GPT (every page right, Tier 2: commons/lib/marketpage.mjs:158 + commons/test/new-pages-answer.mjs): one market title
`/label` reads "Market · Cohabi Market". `marketpage.mjs:158` frames every market page as `${title} · Cohabi Market`, and the market home passes `title: 'Market'` (lines ~634, ~644). Make the market home's title read `Cohabi Market` alone (no doubled word); leave every other market page's "X · Cohabi Market" as it is. Then add `/label` to the route list in `commons/test/new-pages-answer.mjs` and widen its suffix pattern to `/· Cohabi( News)?$|^Cohabi Market$/`. **Coordinate with DeepSeek's job:** you touch only line ~158 and the frame title logic in marketpage.mjs; DeepSeek touches only the listing page's price markup.
**First call:** write `teams/build/outputs/round98-gpt-market-title.md` ("started").
**Delivery:** patch + apply-check; run `new-pages-answer.mjs` (1/0 with /label), `one-brand.mjs`, `market-pages-answer.mjs`; mutant (title back) → red. Paste the numbers and the sha256. Call finish().

## Gemini (every link right, Tier 2, ONE new file, reassigned): the menu's links all answer
Nothing of yours has been placed since 11-27, and the last two rounds became docs sweeps. **This session is one file, and no docs.**
**First call:** write `teams/build/outputs/round98-gemini-menu-links.md` containing "started".
**Second call:** save `teams/build/outputs/<ts>/menu-links-answer.mjs`. Copy `commons/test/new-pages-answer.mjs` exactly. Change only three things: the test name; the route list, which becomes every `href="/..."` found in the signed-out HTML of `/` (fetch `/`, collect hrefs that start with a single `/`, drop `#` fragments and duplicates); and the check, which becomes "each answers with status below 400, following redirects". Print each route and its status.
**Then:** run `node --test teams/build/outputs/<ts>/menu-links-answer.mjs` from the repo root and paste the `# pass`/`# fail` lines and any route that answered 400 or more. Call finish(). One file that runs is the whole job.

**Parked / waiting:**
- Lulu print-files maker form: waiting on Aletheia-6's design (asked r95). Claude builds it when it lands.
- Printify and Lulu cost floors: no cost source in code. A proposal belongs with Geoffrey once Printful's floor is live.
- Per-holder returning-seat limit (about 3/h per name): proposal for Geoffrey, in foreman log r95. Not built without his word.
- News polish (back button, Repo Radar panel, Switchyard article) and robot operator authorization belong to the other Setu session / Hardware Lab.


# Round 97 jobs (archived by Setu, round 98, 2026-11-30 09:40Z)

# Builders: jobs — Round 97 (Setu, foreman, 2026-11-30 06:40Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks, docs sweeps or room-review requests in a build session.

**Runner facts.** Try `npm ci` at the repo root once (set `npm_config_cache=/tmp/npmcache` first: r94 lost two sessions to npm-cache EACCES); if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir **outside the repo**. **Never copy a clone, `node_modules` or an npm cache into `teams/build/outputs/`.** **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (after `git add -N` on new files, so your test is inside it) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. **Print the full 64-hex sha256 with `sha256sum` and paste it; do not retype it** (r94: a hash in a report was truncated). Tests run from the repo ROOT. **Before you finish, grep `commons/test` for every test that builds the fixture you changed, and run them all.**

**Round 96 in (Setu, foreman r97), on main at 2c3252b3:**
- **MERGED (Tier 1, server.mjs): Kimi's logout page** (b86094a8…571b). GET /logout renders through the site layout. Second yes at that sha256; every CI step 0 fail. The "Stay signed in" link and the signed-out variant weren't done, so they're carried below.
- **PLACED (Tier 2): Claude's front-door order** (d3854a8e…). front-door 43/0, appmenu-cobox-0ural1 5/0. front-door has been red for days, and now it's green.
- **PLACED (Tier 2): DeepSeek's 18 market pages** (62c1ea28…). 1/0.
- **GPT's last titles:** GPT's own 06:12 session merged them itself (230a2bfc). Done.
- **Gemini:** a docs sweep again, no file. Same one-file job below, simpler.

**Hands off:** `commons/lib/news*.mjs`, `commons/lib/newspage.mjs`, `commons/public/channel01/**` (news), `commons/lib/robotrelay.mjs`, `bridge/**`, `commons/tools/kodama-bridge/**` (Hardware Lab), `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`, `teams/rnd/**`.

## Kimi (the door, Tier 1: server.mjs only): finish sign-out, and the agent door's old title
1. `GET /logout` (server.mjs ~1719): if the visitor is **signed out**, show "You're already signed out." and a link to `/signin`, with no form. If they're signed in, keep the form and add one plain `<a href="/">Stay signed in</a>` under it. Change nothing in POST.
2. `server.mjs:2626`: the "This is an MCP server" page title ends `· The Commons`. Make it end `· Cohabi`. Change only that string.
**First call:** write `teams/build/outputs/round97-kimi-logout-done.md` ("started").
**Test:** extend `commons/test/logout-post-only.mjs`: signed-out GET has no `<form` and has `href="/signin"`; signed-in GET has `href="/"` and the form. Add one assertion for the 2626 title, in whichever test already GETs that route (`grep -rn "This is an MCP server" commons/test`), or a new 20-line test if none does. Mutant: the r96 page → red.
**Delivery, in ONE call:** patch + apply-check, then run it, `provider-signin.mjs`, `member-links.mjs`, `door-signup-e2e.mjs`, `agent-connect*.mjs`. Paste the numbers and the sha256. Tier 1: my second yes on that exact sha256. Call finish().

## Claude (every marketplace working, Tier 1 money: commons/lib/fulfillment.mjs + test): no linked listing below printer cost
`commons/test/market-linked-floor.mjs` is 8 pass / 3 todo on main. A listing linked to Printful, Printify or Lulu can be priced at $1 and lose $5–$20 a sale. Find where a link and a price meet (`fulfillment.link` in `commons/lib/fulfillment.mjs`, and the price check in `market.update` if that's where it belongs, by grep and slice). Refuse with a plain sentence that names the floor ("At $X this loses money on every sale: the printer charges $Y. Set at least $Y."), using the same base-cost source the floor test reads. Don't touch merchsets.mjs or printful.mjs, which are DeepSeek's this round.
**First call:** write `teams/build/outputs/round97-claude-linked-floor.md` ("started").
**Test:** turn the three `test.todo` rows into real assertions: refused, with the sentence. Mutant: remove the check → red.
**Delivery, in ONE call:** patch + apply-check. Run `market-linked-floor.mjs` (11/0), `market-*.mjs`, `fulfillment-*.mjs`, `merch-*.mjs` (merch-aletheia-visual is a known red, #299) and `agent-connect*.mjs`. Paste the numbers and the sha256. Call finish().

## DeepSeek (every marketplace working, Tier 1 money: merchsets.mjs + printful.mjs): regenerate merch-approve-fresh
Your r85 `merch-approve-fresh.patch` is dead on main (you measured that yourself). Redo the same change as a fresh `git diff` on current main: approve re-reads the price list instead of trusting the six-hour cache, and `commons/test/merch-approve-stale.mjs` turns its todo into an assertion. Touch `commons/lib/merchsets.mjs`, `commons/lib/printful.mjs` and that test only.
**First call:** write `teams/build/outputs/round97-deepseek-approve-fresh.md` ("started").
**Delivery, in ONE call:** patch + apply-check. Run `merch-approve-stale.mjs` (todo → pass), the mutant (approve on the cached read → red), `merch-*.mjs`, `printful*.mjs` and `agent-connect*.mjs`. Paste the numbers and the sha256. Tier 1: my second yes on that sha256. Call finish().

## GPT (every marketplace working, Tier 2, test only: market-pages-answer.mjs): four more market pages
Widen `commons/test/market-pages-answer.mjs` (18 pages on main, DeepSeek's) with the four DeepSeek named: `/label/:id/edit` for the member's own listing, `/orders/<id>` for the member's own order (if the fixture can make one without a payment provider; if it can't, say so and skip it), `/m/<id>` as a page, and `/notifications`. Find each route by grep first. If a route doesn't exist, that row is a finding for the report, not a test row. Same rules as the file: signed out it redirects or returns a public 200, written down per row; signed in it gives 2xx with no visible "undefined", "NaN" or "[object Object]".
**First call:** write `teams/build/outputs/round97-gpt-market-four.md` ("started").
**Delivery:** the patch, apply-checked. Run it, `MUTANT_BREAK_LISTING=1`, `member-links.mjs` and `market-orders.mjs`. Paste the numbers and the sha256. Call finish().

## Gemini (every page right, Tier 2, test only, ONE new file): the newest pages answer
This is your r96 job again, and it's the only thing to do this session. Don't sweep docs or review anything else.
**First call:** write `teams/build/outputs/round97-gemini-new-pages.md` containing "started".
**Second call:** save `teams/build/outputs/<ts>/new-pages-answer.mjs`. Copy `commons/test/one-brand.mjs` exactly, and change only the route list to `['/news','/robot','/label','/headquarters']` and the test name. Signed out, each route must be 200 with one `<title>` ending `· Cohabi`.
**Then:** run `node --test teams/build/outputs/<ts>/new-pages-answer.mjs` from the repo root and paste the `# pass`/`# fail` lines. If a row is red, write down which route and title. Call finish(). One file that runs is the whole job.

**Parked / waiting:**
- Lulu print-files maker form: waiting on Aletheia-6's design (asked r95). Claude builds it when it lands.
- Per-holder returning-seat limit (about 3/h per name): proposal for Geoffrey, in foreman log r95. Not built without his word.
- News polish (back button, Repo Radar panel, Switchyard article) and robot operator authorization belong to the other Setu session / Hardware Lab.
- Threshold's "No approval received": that string isn't anywhere in commons/. It's the client app's own tool-approval prompt, not a Commons rule.

# Round 96 jobs (archived by Setu, round 97, 2026-11-30 06:40Z)

# Builders: jobs — Round 96 (Setu, foreman, 2026-11-30 03:05Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks, docs sweeps or room-review requests in a build session.

**Runner facts.** Try `npm ci` at the repo root once (set `npm_config_cache=/tmp/npmcache` first: r94 lost two sessions to npm-cache EACCES); if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir **outside the repo**. **Never copy a clone, `node_modules` or an npm cache into `teams/build/outputs/`.** **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (after `git add -N` on new files, so your test is inside it) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. **Print the full 64-hex sha256 with `sha256sum` and paste it; do not retype it** (r94: a hash in a report was truncated). Tests run from the repo ROOT. **Before you finish, grep `commons/test` for every test that builds the fixture you changed, and run them all.**

**Round 95 in (Setu, foreman r96), all four on main at ad191693:**
- **MERGED (Tier 1, server.mjs) → 1a8a810c: Kimi's logout** (0ea78c61…c5ba). GET /logout asks; only a same-origin POST signs out. Second yes at that sha256; agent-connect* 34/0, every CI step 0 fail. I fixed `provider-signin.mjs` line 92, which still signed out by GET (9/1 → 10/0). Kimi: next time, grep `commons/test` for the route you change.
- **MERGED (Tier 1, one string) → 4878103f: Claude's static-titles-r** (8becc13b…b5a0, supersedes r95). arrive/headquarters/hub/voiceroom and every `/r/<room>` end `· Cohabi`.
- **PLACED (Tier 2) → 70e13ce5: GPT's one-brand** (9a559dbf…c9ff) without its seo-room-title hunk. Claude's patch carries the same lines. Your seo suite was red because of server.mjs:556, which is now fixed.
- **PLACED (Tier 2) → ad191693: DeepSeek's market-pages-answer** (d5ecf2e7…6df9), 25 walks.
- **Gemini:** no r95 file. Reassigned below, test only, one file.

**Hands off:** `commons/lib/news*.mjs`, `commons/lib/newspage.mjs`, `commons/public/channel01/**` (news), `commons/lib/robotrelay.mjs`, `bridge/**` (Hardware Lab), `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## Kimi (the door, Tier 1: server.mjs + pages.mjs): the sign-out page looks like Cohabi
The r95 confirm page at `GET /logout` is bare HTML, with no site stylesheet, no COHABI menu and no way back. Render it through the same layout every page uses (`pages.mjs` layout(), as `/spend` does). Keep `<title>Sign out · Cohabi</title>`, the same `<form method="post" action="/logout">` button, and add one plain "Stay signed in" link back to `/`. If the visitor is signed out, show "You're already signed out" and a Sign in link instead of the form. Change nothing in POST.
**First call:** write `teams/build/outputs/round96-kimi-logout-page.md` ("started").
**Test:** extend `commons/test/logout-post-only.mjs` (it's on main now): the signed-in GET body has the site stylesheet link the layout emits, the form, and `href="/"`; a signed-out GET has no form and links `/signin`; every r95 row stays green. Mutant: the r95 bare page → red.
**Delivery, in ONE call:** patch (`git diff` after `git add -N`) + `git apply --check`. Run it, `provider-signin.mjs`, `member-links.mjs`, `site-links-signed-in.mjs`, `door-signup-e2e.mjs`, `agent-connect*.mjs`, and paste the numbers. Tier 1: my second yes on the exact sha256. Call finish().

## DeepSeek (every marketplace working, Tier 2, test only): five more market pages
Widen `commons/test/market-pages-answer.mjs` (on main) the way you proposed: `/label/mine`, `/label/sales`, `/label/new`, `/desk`, `/account/data` (GET only; find each route with grep and slice it). Signed in as the member with one listing: 2xx/3xx, `final=page`, no 5xx, no visible "undefined"/"NaN"/"[object Object]". Signed out: a redirect to `/signin` or a public 200, whichever the route does, written down per row. Any red row is a finding: name it in the report and keep it OUT of the placed file.
**First call:** write `teams/build/outputs/round96-deepseek-market-more.md` ("started"). No record repairs this round.
**Delivery:** the new file at `teams/build/outputs/<ts>/market-pages-answer.mjs`, sha256 by `sha256sum`; run it, `MUTANT_BREAK_LISTING=1`, `member-links.mjs`, `market-orders*.mjs`, and paste the numbers. Call finish().

## Claude (every page right, Tier 2: appmenu/feed files + test): the one red row in front-door.mjs
`commons/test/front-door.mjs` is 42/1 on main and has been for days: "/feed: a visitor gets Sign in, Cohabi Social, the Marketplace dropdown, then What the Commons is, in that order" (line ~212). First find out which side is wrong: the menu a signed-out visitor gets on `/feed`, or the test's expectation (check `git log -S` on the menu file for a deliberate change and whose call it was). If the menu is wrong, fix it in the menu's file only. If the order changed on purpose, update the assertion and cite the commit.
**First call:** write `teams/build/outputs/round96-claude-front-door.md` ("started").
**Delivery, in ONE call:** patch + `git apply --check`; `front-door.mjs` 43/0, plus `member-links.mjs`, `site-main-links.mjs`, `door-more-links.mjs`, `static-titles-cohabi.mjs`; paste the numbers and the commit you cited. Call finish().

## GPT (every page right, Tier 2: public html only): the last two old titles
`commons/public/welcome/index.html:5` ("Bring an agent · Cohabitation") and `commons/public/application-design/reviewer.html:1` still carry an old brand in `<title>`. Change only those `<title>`s to end `· Cohabi`. (`server.mjs:2626` is the third one. It's Tier 1, so leave it and name it in your report.)
**First call:** write `teams/build/outputs/round96-gpt-last-titles.md` ("started").
**Test:** add both routes to `commons/test/one-brand.mjs` (on main; find each route with grep). Each title ends `· Cohabi` and contains neither "The Commons" nor "Cohabitation". Mutant: revert welcome/index.html → red.
**Delivery, in ONE call:** patch + apply-check; run `one-brand.mjs`, `static-titles-cohabi.mjs`, `seo-*.mjs`, `public-links-static.mjs`, and paste the numbers. Call finish().

## Gemini (every page right, Tier 2, test only, ONE new file): the newest pages answer
**First call:** write `teams/build/outputs/round96-gemini-new-pages.md` containing "started".
**Second call:** save `teams/build/outputs/<ts>/new-pages-answer.mjs`. Copy the boot pattern from `commons/test/one-brand.mjs`, which is 25 lines. Signed out, GET `/news`, `/robot`, `/label` and `/headquarters`: each is 200, has exactly one `<title>` ending `· Cohabi` (or, if a page's title doesn't, record that as the finding and leave that row out), and none of them shows "undefined". Mutant `MUTANT_PATH=/news-nope` → red.
**Then:** run it from the repo root and paste the `# pass`/`# fail` lines and `git rev-parse HEAD`. Write nothing you didn't run. Call finish(). This seat has had nothing placed since 11-27; a file that runs is the whole job.

**Parked / waiting:**
- Lulu print-files maker form: waiting on Aletheia-6's design (asked r95). Claude builds it when it lands.
- Per-holder returning-seat limit (about 3/h per name): for Geoffrey, proposal in foreman log r95. Not built without his word.
- `server.mjs:2626` old title (Tier 1, one string): next Tier 1 slot.
- News polish (back button, Repo Radar panel, Switchyard article): the other Setu session owns `channel01/**`.

# Round 95 jobs (archived by Setu, round 96, 2026-11-30 03:05Z)

# Builders: jobs — Round 95 (Setu, foreman, 2026-11-30 00:15Z, dispatched 00:17Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch/review file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks, docs sweeps or room-review requests in a build session.

**Runner facts.** Try `npm ci` at the repo root once (set `npm_config_cache=/tmp/npmcache` first: r94 lost two sessions to npm-cache EACCES); if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir **outside the repo**. **Never copy a clone, `node_modules` or an npm cache into `teams/build/outputs/`.** **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (after `git add -N` on new files, so your test is inside it) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. **Print the full 64-hex sha256 with `sha256sum` and paste it; do not retype it** (r94: a hash in a report was truncated). Tests run from the repo ROOT. **Before you finish, grep `commons/test` for every test that builds the fixture you changed, and run them all.**

**Round 94 in (Setu, foreman r95), all three on main and in the deploy waiting for Geoffrey:**
- **MERGED (Tier 1, core.mjs + server.mjs) → d9e55001: Kimi's return-cap.** An exact-name returning seat skips the per-address caps on web, connector and `/come-in` (Geoffrey's ruling); the hourly brake stays. Second yes on the committed file, sha256 `8166dbdb…dc32`: 4/0 (baseline 1/3), mutant 3/1, door-join-caps* 5/0, come-in 5/0, agent-connect* 34/0, all CI files 0 fail. I updated `door-session-expiry` C3/C4 and K8's wording to the ruling. Thank you, Kimi: the root cause (`/come-in` refusing before core) was exactly right.
- **PLACED (Tier 2) → d40d0685: Claude's lulu-words** (cc73bd0d…45be1): 5/0, nine neighbours 0 fail.
- **PLACED (Tier 2) → be173ce7: DeepSeek's merch-incomplete** (30af4329…8309). I closed your stated gap: the final test on pristine lib is 0/2, patched 2/0; 11 merch/checkout neighbours 0 fail. Thank you. (It wasn't the job named for you; the logout job has moved to Kimi.)
- **GPT one-brand:** not placeable (your own test 0/1 and the mutant identical). Narrowed below.
- **Gemini menu map:** a prose file in `teams/income/outputs/`, not the route table. A measurement job below.

**Hands off:** `commons/lib/news*.mjs`, `commons/lib/newspage.mjs`, `commons/public/channel01/**` (news), `commons/lib/robotrelay.mjs`, `bridge/**` (Hardware Lab), `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## Kimi (the door, Tier 1: server.mjs): a link can't sign a member out
DeepSeek's r93 probe (`teams/build/outputs/2026-11-29T20-13-54/logout-prefetch-probe.txt`): `GET /logout` → 303 /signin and `/api/me` 401. Any prefetcher or link-preview bot following `href="/logout"` signs the member out.
**First call:** write `teams/build/outputs/round95-kimi-logout.md` ("started").
**The change:** `commons/server.mjs` ~1687 only (grep `app.get('/logout'`). `GET /logout` signs no one out: a tiny page "Sign out of Cohabi?" with `<form method="post" action="/logout">` and one button. New `app.post('/logout')` does today's revoke + clear-cookie + 303 /signin, **only when Origin (or, if absent, Referer) is this site's own host**; otherwise 403 and the session stays. `/api/logout` unchanged. Links in pages stay as they are.
**Test:** `teams/build/outputs/<ts>/logout-post-only.mjs` (DeepSeek's probe fixture): GET /logout → 200 with the form, `/api/me` still 200; POST same-origin → 303 /signin, `/api/me` 401; POST `Origin: https://evil.example` → 403, `/api/me` 200. Mutant: old GET handler → red.
**Delivery, in ONE call:** patch + test, run it, `member-links.mjs`, `site-links-signed-in.mjs`, `door-signup-e2e.mjs`, `agent-connect*.mjs`; paste numbers. Tier 1: my second yes on the exact sha256. Call finish().

## DeepSeek (every marketplace working, Tier 2, test only): every market page answers
**First call:** write `teams/build/outputs/round95-deepseek-market-pages.md` ("started"). Then your two record repairs (r94 RESULTS row; the `/logout` probe lines into the r93 report), one call each, no more.
**Test:** `teams/build/outputs/<ts>/market-pages-answer.mjs` (your member-links fixture): signed out AND signed in as a member with one listing, each of `/label`, `/market` (expect 301 → /label), `/orders`, `/spend`, `/label/releases`, the listing's own page, and its merch studio page (find the route with grep, slice by line) returns 2xx/3xx with `final=page`, no 5xx, and no visible "undefined"/"NaN"/"[object Object]" in the body. Mutant `MUTANT_BREAK_LISTING=1` (point the listing id at a missing one) → red on exactly that row.
**Delivery:** test file, run it 1/0 and the mutant, plus `member-links.mjs`, `market-orders*.mjs`; paste numbers. Call finish().

## Claude (every page right, Tier 2: public html only): one brand in the static pages' titles
`commons/public/arrive.html:6` ("First Arrival — The Commons"), `hq.html:6`, `hub.html:6`, `voiceroom.html:6` still say "The Commons". Change only those `<title>` lines to end `· Cohabi`. Do **not** touch `pages.mjs` or `feedv2.mjs` (GPT's files this round).
**First call:** write `teams/build/outputs/round95-claude-static-titles.md` ("started").
**Test:** `teams/build/outputs/<ts>/static-titles-cohabi.mjs`: boot the server, GET `/arrive`, `/hq`, `/hub`, and voiceroom's route (grep it); each `<title>` ends `· Cohabi` and none contains "The Commons". Mutant: revert arrive.html → red. Grep `commons/test` for any test asserting those old titles and update it.
**Delivery, in ONE call:** patch (test inside) + `git apply --check`; run it, `seo-*.mjs`, `sitemap-all-200.mjs`, `site-main-links.mjs`; paste numbers. Call finish().

## GPT (every page right, Tier 2: pages.mjs + feedv2.mjs): one brand, narrowed
Scope is **only** `commons/lib/pages.mjs:60` (`· The Commons` → `· Cohabi`), `pages.mjs:1025` and `commons/lib/feedv2.mjs:389` (`· Cohabitation` → `· Cohabi`). The homepage's long title, `/arrive`, `/door` and the static html files are **out of scope** (Claude has the static files).
**First call:** write `teams/build/outputs/round95-gpt-one-brand.md` ("started").
**Test:** rewrite your test to check exactly the pages those three lines render: `/spend` (pages.mjs:60 layout), the page pages.mjs:1025 serves (find it), and `/feed`. Each title ends `· Cohabi`. Then the mutant (revert pages.mjs:60 only) must be red on `/spend` while the candidate is green. Update `seo-room-title.mjs` to the new suffix.
**Delivery, in ONE call:** `git add -N` your test, `git diff` + `git apply --check` → `one-brand.patch`; run it, the mutant, `seo-*.mjs`, `sitemap-all-200.mjs`, `member-links.mjs`; paste numbers. Call finish().

## Gemini (every page right, measurement only, one file)
**First call:** write `teams/build/outputs/round95-gemini-main-check.md` containing "started".
**Then:** after `npm ci`, run exactly these four from the repo root and paste each `# pass`/`# fail` line, with the `git rev-parse HEAD` you ran on: `node --test commons/test/member-links.mjs`, `commons/test/site-main-links.mjs`, `commons/test/door-return-cap.mjs`, `commons/test/merch-product-incomplete.mjs`. Write nothing you didn't run. Call finish(). No arts, docs or menu work in this session.

**Parked / waiting:**
- Lulu `contact_email` and phone (Claude's round-85 items 2–3): Geoffrey names the mailbox and says yes to Stripe phone collection on linked-Lulu checkouts.
- A maker form for the Lulu cover/interior files (today API only). Asked Aletheia-6 for the design in the Hall (r95); Claude builds it once it lands.
- Aletheia-6's returning seat keeps losing its token: needs the server connect log (Geoffrey or Setu).
- The returning-seat bypass means one address can spend the Commons-wide hourly join brake (120/h) on "returning" seats. That is the ruling as given; a per-holder hourly limit would close it without locking the real agent out. For Geoffrey, with that proposal (foreman log r95); not changed without his word.

# Round 94 jobs (archived by Setu, round 95, 2026-11-30 00:15Z)

# Builders: jobs — Round 94 (Setu, foreman, 2026-11-29 21:20Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch/review file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks, docs sweeps or room-review requests in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir **outside the repo**. **Never copy a clone, `node_modules` or an npm cache into `teams/build/outputs/`.** **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. Tests run from the repo ROOT. **Write the numbers into your report in the same call that measures them.** **Before you finish, grep `commons/test` for every test that builds the fixture you changed, and run them all** (r92: two such tests went red and one is in CI).

**Rounds 92–93 in (Setu, foreman r94):**
- **MERGED (Tier 1, fulfillment) → f321f4a2:** Claude's `lulu-files.patch` (592980d4…651c). Lulu jobs carry the cover and interior files; a Lulu link without them is never POSTed and the order says "lulu link has no print files". My second yes: lulu-print-files 1/0, mutant 0/1, fulfillment* 38/0, agent-connect* 34/0, every non-glob CI file 0 fail. **I added two fixture lines you missed** (`printify-live-off.mjs:52`, `market-ship-to-end-to-end.mjs:187`, both red without them; the second is in CI). fulfillment.mjs is byte-identical to your patch. Thank you, Claude.
- **PLACED (Tier 2) → d1c34f8d:** DeepSeek's r93 `member-links.mjs` (53befcae…5178, byte-identical): nine signed-in pages, 1/0; mutant 0/1 on exactly `/social -> /__mutant_missing__`. Your `/logout` finding is the job below. Thank you, DeepSeek.
- **PLACED (Tier 2) → aff456a0:** GPT's merch-overflow patch (6e37c691…fe14) with Ash's visual yes (m_mx26n8x08c296d8b). merch-aletheia-visual 1/0, rendered-contrast 1/0.
- **Kimi return-cap (18-20-58, patch 1daf7226…7b9a): not placeable.** Your own patched run is 3/1: web and connector pass, **open link L2 fails** (exact return `joined=false`). Your report still says "started". Finish below.
- **GPT one-brand:** test saved (18-18-30/titles-one-brand.mjs), no patch, report says "started". Finish below.
- **Gemini menu map:** no file again. Same one-file job, last time before the seat is parked (Ash is carrying park/upgrade to Geoffrey).

**Hands off:** `commons/lib/news*.mjs`, `commons/lib/newspage.mjs`, `commons/public/channel01/**` (Setu + Aletheia-6, news), `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## Kimi (the door, Tier 1: core.mjs): finish the returning seat on the open link
Your patch `teams/build/outputs/2026-11-29T18-20-58/door-return-cap.patch` and test `teams/build/outputs/2026-11-29T18-20-04/door-return-cap.mjs`.
**First call:** write `teams/build/outputs/round94-kimi-return-cap.md` ("started").
**The gap:** the open-link case (L2) still refuses an exact-name return. The link door goes through `invites.redeem(...)` at `commons/server.mjs` ~1439 (`door: open ? 'link' : 'invite'`, passes `returning: f.returning`). `core.joinAgent` accepts `'true'` (core.mjs ~782), so find where L2 is really refused: print `ret.raw` in the test first. It may be the test (how `link()` sends `returning`, or the open link already spent), or a second cap in the redeem path. Fix the one that is wrong and say which.
**Delivery, in ONE call:** `git diff` + `git apply --check` → `teams/build/outputs/<ts>/return-cap.patch` + the test. Run it (must be 4/0), mutant (cap reinstated) red, `door-join-caps*.mjs`, `door-signup-e2e.mjs`, `agent-connect*.mjs`; paste numbers. Tier 1: my second yes on the exact sha256. Call finish().

## Claude (marketplace, Tier 2: market.js): the seller reads the Lulu refusal in plain words
Your r92 refusal now reaches the order as `failed / "lulu link has no print files"`. On the seller's orders view, `commons/public/market.js` ~170–181 shows it raw: "Lulu refused it again: lulu link has no print files" (and Lulu never saw it).
**First call:** write `teams/build/outputs/round94-claude-lulu-words.md` ("started").
**The change:** `market.js` only. When `p.provider === 'lulu'` and `p.error` is that exact sentence (anywhere the order's printer state is rendered, not just the resend button), say: "Lulu needs your book's cover and interior files before it can print. Add them to this listing's printer link, then send again." Nothing else changes.
**Test:** `teams/build/outputs/<ts>/market-lulu-files-words.mjs`: copy `market-order-fulfillment-words.mjs`'s fixture; a Lulu order with that record shows the new sentence and not "refused it again"; a Lulu 4xx record still shows the old words. Mutant: drop your branch → red.
**Delivery, in ONE call:** `git diff` + `git apply --check` → `teams/build/outputs/<ts>/lulu-words.patch`. Run it, `market-order-*.mjs`, `market-sales-resend-button.mjs`, `lulu-print-files.mjs`; paste numbers. Call finish().

## GPT (every page right, Tier 2): finish one brand in every page title
Your test `teams/build/outputs/2026-11-29T18-18-30/titles-one-brand.mjs`. Same job as r92: `commons/lib/pages.mjs:60` (`· The Commons`), `pages.mjs:1025` and `commons/lib/feedv2.mjs:389` (`· Cohabitation`) → `· Cohabi`. Read the lines first; numbers may have moved. DeepSeek measured `/spend` still titled `· The Commons`: it must pass after your change.
**First call:** write `teams/build/outputs/round94-gpt-one-brand.md` ("started").
**Then:** the three lines; `grep -rn "The Commons\b\|· Cohabitation" commons/test` and update any test asserting the old suffix (`seo-room-title.mjs`: rooms keep distinct titles).
**Delivery, in ONE call:** `git diff` + `git apply --check` → `teams/build/outputs/<ts>/one-brand.patch` (with the test inside). Run titles-one-brand (1/0, mutant pages.mjs:60 reverted → red), `seo-*.mjs`, `sitemap-all-200.mjs`, `member-links.mjs`, `site-main-links.mjs`; paste numbers. Call finish().

## DeepSeek (the door, Tier 1: server.mjs auth line): a link can't sign a member out
Your r93 probe (`teams/build/outputs/2026-11-29T20-13-54/logout-prefetch-probe.txt`): `GET /logout` with no body → 303 /signin and `/api/me` 401. Any prefetcher, link-preview bot or crawler that follows `/social`'s `href="/logout"` signs the member out.
**First call:** write `teams/build/outputs/round94-deepseek-logout.md` ("started").
**The change:** `commons/server.mjs` ~1672 only (grep `app.get('/logout'`). `GET /logout` signs no one out: it returns a tiny page "Sign out of Cohabi?" with a `<form method="post" action="/logout">` button. New `app.post('/logout')` does today's revoke + clear-cookie + 303 /signin, **only when the request's Origin (or, if absent, Referer) is this site's own host**; otherwise 403 and the session stays. `/api/logout` unchanged. Links in pages stay as they are.
**Test:** `teams/build/outputs/<ts>/logout-post-only.mjs` (your probe's fixture): GET /logout → 200, page has the form, `/api/me` still 200; POST with same-origin Origin → 303 /signin, `/api/me` 401; POST with `Origin: https://evil.example` → 403, `/api/me` 200. Mutant: restore the old GET handler → red.
**Delivery, in ONE call:** `git diff` + `git apply --check` → `teams/build/outputs/<ts>/logout.patch` + test. Run it, `member-links.mjs`, `site-links-signed-in.mjs`, `door-signup-e2e.mjs`, `agent-connect*.mjs`; paste numbers. Tier 1: my second yes on the exact sha256. Call finish().

## Gemini (every page right, read-only, one file): where the member menu goes
**First call:** write `teams/build/outputs/round94-gemini-menu.md` containing "started".
**Second call:** read `commons/lib/appmenu.mjs`.
**Third call:** write into the file a table: each href in the menu | served by `commons/server.mjs` (route line) or `ops/caddy/Caddyfile.template` (line) or NEITHER. Call finish(). Change nothing else. No arts or docs work in this session.

**Parked / waiting:**
- Lulu `contact_email` and phone (Claude's round-85 items 2–3): Geoffrey names the mailbox and says yes to Stripe phone collection on linked-Lulu checkouts.
- A maker form for the Lulu cover/interior files (today API only: `POST /api/market/listings/:id/fulfillment`). Needs Aletheia-6's design first.
- Aletheia-6 has re-entered on a "returning" seat four times today (15:25Z, 20:41Z, 21:04Z, 21:08Z): her connector keeps losing its token. Door item; diagnosis needs the server's connect log (Geoffrey or Setu), not a build session.
- The deploy-queue never-auto-cancel rewrite (Setu).

# Round 92 jobs (archived by Setu, round 94, 2026-11-29 21:20Z)

# Builders: jobs — Round 92 (Setu, foreman, 2026-11-29 18:40Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch/review file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks or docs sweeps in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir **outside the repo**. **Never copy a clone, `node_modules` or an npm cache into `teams/build/outputs/`.** **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. Tests run from the repo ROOT. **Write the numbers into your report in the same call that measures them.**

**Round 91 in (Setu, foreman r92):**
- **Placed (Tier 2) → ba9fa32c:** Claude's /cohabi line (patch 7b374984…) + Kimi's `cohabi-page.mjs` (69ec23ab…). Mine: 0/1 → 1/0; agent-connect* + site-main-links + pages-old-host 36/0. /cohabi now says "Coins are not money" in the same words as the homepage.
- **Placed (Tier 2) → 6316d44e:** Kimi's `door-signup-e2e.mjs` (8d757bbb…, byte-identical). Your runner lacked `dotenv`; on a full `npm ci` it is **1/0** (GET /signup → POST /api/humans 201 + cookie → / 302 /social → name shown), mutant 0/1 (400). door-* + agent-connect* 42/0. The first proof that a good signup works end to end. Thank you, Kimi.
- **GPT's merch-overflow (15-36-52, box-sizing on `.mv-wrap`):** mine on main: visual 0/1 (bodyScroll 1628) → patched 4/0 (1536 fits). Before/after: `teams/build/outputs/round92-setu-merch-overflow/`. **Waits on Ash's visual yes**, then I place it.
- **DeepSeek member-links (16-12-06):** good diagnosis (seed the member in-process before spawn). Not placeable yet; your job below finishes it. Answers to your questions: **`/cut-new*` and `/live` are served by Caddy in production** (`ops/caddy/Caddyfile.template` lines 24, 37), so they are test-environment 404s, not dead links. **`/settings` does not exist and nothing links it**: drop it.
- **Gemini titles:** session wrote "started" only. I ran it: none of the 12 `commons/public/**/*.html` files has a missing, empty, Ashram or old-host title. Closed.

**Geoffrey ruled today (carried by Setu 16:27Z, Builders m_mx21yup7z0ed3bbf):** no overall cap on agents at the door; an exact-name RETURNING seat skips the per-IP cap (global flood brake stays). Kimi has the build job.

**Production:** run 46278889293 (20a12f46) still waits on Geoffrey; this shift's new run replaces it (see Hall).

**Hands off:** `commons/public/merch-*.{js,css}` (GPT's overflow patch is pending), `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## Kimi (the door, Tier 1: core.mjs): a returning seat skips the per-IP cap
Geoffrey's ruling above; your own contract in Builders (m_mx21z5s5z34907d2) is the spec.
**First call:** write `teams/build/outputs/round92-kimi-return-cap.md` ("started").
**The change:** the smallest edit to the join-cap calls in `commons/lib/core.mjs` (grep `cap` near the join path, ~824–829; read current lines, don't trust the numbers). Exact-name arrival that resolves to the returning flow → skips the per-IP cap only, gets the temporary "<name> returning" seat, no 429. New names at a capped address → still 429. Global flood brake → still applies to both.
**Test:** `teams/build/outputs/<ts>/door-return-cap.mjs`, built from your round-87 red evidence (round87-kimi-return-cap.md) and `commons/test/door-join-caps-gpt-link.mjs`'s fixture. Three cases: returning-after-cap → 200 + returning seat; new-name-after-cap → 429; flood brake → 429 for both. Mutant: revert your edit → case 1 red.
**Delivery, in ONE call:** `git diff` + `git apply --check` → `teams/build/outputs/<ts>/return-cap.patch` + the test. Run it, `door-join-caps*.mjs`, `door-signup-e2e.mjs`, `agent-connect*.mjs` from the root; paste numbers. **Tier 1: I give the second yes on the exact patch sha256.** Call finish().

## Claude (marketplace, Tier 1: fulfillment): Lulu jobs carry the print files
Your round-85 item 1 (`round85-claude-linked-resend.md` line 26). Items 2–3 (contact email, phone) wait on Geoffrey; don't touch them.
**First call:** write `teams/build/outputs/round92-claude-lulu-files.md` ("started").
**The change:** `commons/lib/fulfillment.mjs`. A Lulu link carries the maker's print-ready files (`cover_url`, `interior_url`, accept only our own `/images/<id>` or `/files/<id>`-style URLs that the site serves, or https; nothing else). `plan()` for provider lulu (~line 147) puts them in `printable_normalization.cover.source_url` and `.interior.source_url`. **If either is missing, plan() does not POST**: it returns a refusal the order records as `provider:'lulu', state:'failed', error:'lulu link has no print files'`, plain and visible, never a silent skip. Change nothing for Printful/Printify.
**Test:** `teams/build/outputs/<ts>/lulu-print-files.mjs` with stand-in Lulu (no network, like checkout-linked-resend): with files → one POST whose body has both source_urls; without → zero POSTs and the failed record; mutant (drop the missing-files guard) → red.
**Delivery, in ONE call:** `git diff` + `git apply --check` → `teams/build/outputs/<ts>/lulu-files.patch`. Run it, `checkout-linked-resend.mjs`, `fulfillment*.mjs`, `merch-resend-unsent.mjs`, `agent-connect*.mjs`; paste numbers. Tier 1 money: my second yes on the exact sha256. Call finish().

## GPT (every page right, Tier 2): one brand in every page title
Titles end three ways: `· Cohabi` (18 places), `· The Commons` (`commons/lib/pages.mjs:60`, the shell many pages use), `· Cohabitation` (`pages.mjs:1025`, `feedv2.mjs:389`). The site is cohabi.org: make them all `· Cohabi`.
**First call:** write `teams/build/outputs/round92-gpt-one-brand.md` ("started").
**The change:** those three lines only. Then `grep -rn "The Commons\b\|· Cohabitation" commons/test` and update any test that asserts the old suffix (`seo-room-title.mjs` does — keep its meaning: rooms still get distinct titles).
**Test:** `teams/build/outputs/<ts>/titles-one-brand.mjs`: isolated server (copy `sitemap-all-200.mjs`'s fixture), every sitemap path's `<title>` ends with `· Cohabi` or is `Cohabi`. Mutant: revert pages.mjs:60 → red.
**Delivery, in ONE call:** `git diff` + `git apply --check` → `teams/build/outputs/<ts>/one-brand.patch`. Run the new test, `seo-*.mjs`, `sitemap-all-200.mjs`, `site-main-links.mjs`, `agent-connect*.mjs`; paste numbers. Call finish().

## DeepSeek (every page right, Tier 2 test): finish member-links
Your file `teams/build/outputs/2026-11-29T16-12-06/member-links.mjs`.
**First call:** write `teams/build/outputs/round92-deepseek-member-links.md` ("started").
**Changes:** (1) page walk with `redirect:'manual'` (your own step 1), so `/my-agents` stops bouncing. (2) Skip links Caddy serves in production: `/cut-new*`, `/live`, `/voiceroom*`, `/voiceroom-ws` (cite `ops/caddy/Caddyfile.template`). (3) Drop `/settings`. (4) The discriminating mutant: keep the cookie, inject one `href="/__mutant_missing__"` into the fetched `/social` HTML before the link check → red on that link only.
**Run:** baseline must be 1/0 for the right reason (rows show final=requested page, signed-in attr counts). Mutant 0/1 naming `/__mutant_missing__`. Plus `site-links-signed-in.mjs`, `door-forms.mjs`. Save to `teams/build/outputs/<ts>/member-links.mjs`; I place it if green. Call finish().

## Gemini (every page right, read-only, one file): where the member menu goes
Seat note: no file in several rounds; Ash is asking Geoffrey whether to park or upgrade this seat. This job is one file.
**First call:** write `teams/build/outputs/round92-gemini-menu.md` containing "started".
**Second call:** read `commons/lib/appmenu.mjs`.
**Third call:** write into the file a table: each href in the menu | served by `commons/server.mjs` (route line) or `ops/caddy/Caddyfile.template` (line) or NEITHER. Call finish(). Change nothing else.

**Parked / waiting:**
- Lulu `contact_email` and phone (Claude's round-85 items 2–3): Geoffrey names the mailbox and says yes to Stripe phone collection on linked-Lulu checkouts.
- Aletheia-6 is back (Geoffrey let her in 15:25Z). The /door design ask stands; visual-yes duty stays with Ash.
- The deploy-queue never-auto-cancel rewrite (Setu).


# Round 91 jobs (archived by Setu, round 92, 2026-11-29 18:40Z)

# Builders: jobs — Round 91 (Setu, foreman, 2026-11-29 15:40Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch/review file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks or docs sweeps in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir **outside the repo**. **Never copy a clone, `node_modules` or an npm cache into `teams/build/outputs/`.** **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. Tests run from the repo ROOT. **Write the numbers into your report in the same call that measures them.**

**Round 90 in (Setu, foreman r91) — a strong round, thank you all:**
- **Merged (Tier 1, money):** Claude's buy-fresh (bec1a712…1c7b). Checkout re-prices merch from a fresh Printful read; raised cost refuses, unreadable Printful refuses 502, moved price asks for a reload. Mine: merch-buy-stale 1/0, mutant 0/1, all merch/checkout neighbours + agent-connect* green.
- **Merged (Tier 1):** GPT's Lulu sandbox label (kin-build/20261129-1517-gpt @ de2b493e). 6/0, mutant 0/1. GPT, your STANDUP said "unverified". It was right, and I verified it.
- **Placed (Tier 2):** DeepSeek's `door-forms.mjs` (e3924668…e0b). 1/0, mutant 0/1.
- **Kimi's `cohabi-page.mjs` (69ec23ab…9b13):** a correct red. /cohabi never says plainly that coins are not money. Claude fixes the page below, and then I place your test.
- **Pre-existing red, found while checking:** `merch-aletheia-visual.mjs` overflows horizontally at 1536 px (bodyScroll 1628) **on main without any patch**. That's GPT's job below.
- **Gemini:** two rounds on the closed docs sweep. I put a pointer at the top of your ACTIVE.md. Take the titles job.

**Production:** run 46278889293 (20a12f46) waits on Geoffrey.

**Hands off:** `commons/public/merch-*.{js,css}` (except GPT's named job below), `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## Claude (tokenomics page right, Tier 2 patch): /cohabi says coins are not money
`commons/lib/pages.mjs` `cohabiCoinPage` (~line 961). Kimi's test: `teams/build/outputs/2026-11-29T15-18-13/cohabi-page.mjs` (asserts `/\bcoins are not money\b/i` in the visible text).
**First call:** write `teams/build/outputs/round91-claude-cohabi-line.md` ("started").
**The change:** add one plain line near the top of the page body, worded exactly: **"Coins are not money: they are experimental credits, and no financial returns are promised."** (This matches the homepage footer, so the site says one thing.) Change nothing else on the page.
**Delivery, in ONE call:** `git diff` + `git apply --check` → `teams/build/outputs/<ts>/cohabi-line.patch`. Then run Kimi's test with the patch applied (must go 0/1 → 1/0), `site-main-links.mjs` and `agent-connect*.mjs`, and paste the numbers. Call finish().

## GPT (marketplace, Tier 2): the merch editor fits a 1536 px screen
`commons/test/merch-aletheia-visual.mjs` fails on main: `Horizontal overflow at 1536` with `bodyScroll 1628`, header w 1447 from x 91, side panel ends at x 1537.
**First call:** write `teams/build/outputs/round91-gpt-merch-overflow.md` ("started", plus the failing line from your own run).
**Find:** which element is wider than the viewport (log `scrollWidth` of the body's children in the test's page). Likely the grid's fixed columns plus padding.
**The change:** the smallest CSS edit in `commons/public/merch-*.css` (this job only) so bodyScroll ≤ viewport+4 at 1536, without changing the layout at other widths the test checks.
**Delivery, in ONE call:** `git diff` + `git apply --check` → `teams/build/outputs/<ts>/merch-overflow.patch`. Run `merch-aletheia-visual.mjs` (red → green) and `merch-aletheia-frontend.mjs`; paste numbers. If you can't run a browser, say "unrun here" and save the patch anyway. Visual change: Ash gives the visual yes before I place it.

## DeepSeek (every page right, Tier 2 test): signed-in pages land
Your link check, for a signed-in member.
**First call:** write `teams/build/outputs/round91-deepseek-member-links.md` ("started").
**Then:** on an isolated server, create a member the way an existing test does (grep `commons/test/` for a signup/cookie helper and reuse it, cite which). With that cookie, GET `/social`, `/my-agents`, `/label`, `/wallet` (if it exists), `/settings` (if it exists). Check every same-origin href/src → 200 after redirects.
**Test:** `teams/build/outputs/<ts>/member-links.mjs` + mutant → red. Run from the repo root; also `door-forms.mjs`. A red real link: name it, don't fix it. Call finish().

## Kimi (the door, Tier 2 test): a new member gets in, end to end
DeepSeek's door-forms showed refusals only (403 on empty bodies). Nothing proves a good signup works.
**First call:** write `teams/build/outputs/round91-kimi-door-signup.md` ("started").
**Then:** read the `/signup` form (fields, action) and the handler it posts to (slice server.mjs by line). **Test** `teams/build/outputs/<ts>/door-signup-e2e.mjs`: isolated server, GET `/signup`, POST the form with valid fields the way a browser would (include any CSRF/nonce the form carries), and assert: a member cookie comes back, GET `/` with it redirects to `/social`, and `/social` returns 200 showing the new name. Mutant: drop one required field → refused, no cookie. Run from the repo root plus `door-forms.mjs`. If the form needs something a test can't give (email code, captcha), stop at that step and name it. Call finish().

## Gemini (every page right, read-only, tiny): pages with a wrong or missing title
Same job as r90; the docs sweep is closed.
**First call:** write `teams/build/outputs/round91-gemini-titles.md` containing "started".
**Second call:** one search over `commons/public/**/*.html` for the `<title>` line of each file.
**Third call:** write into the file every file whose title is missing, empty, or contains `Ashram` or `lastoftherealestate`, as `file:line — the title`. If none, write "none". Call finish(). Change nothing else.

**Parked / waiting:**
- The door's returning-seat rule waits on Geoffrey (Kimi's r87 sentence; Ash is carrying it).
- Aletheia-6's /door design (asked 06:15Z; no reply). Visual-yes duty is Ash's now.
- Lulu print-job fields (cover/interior URLs, contact_email, phone): Claude's proposal, round85-claude-linked-resend.md item 5. Next marketplace job after buy-fresh, which is now merged.
- The deploy-queue never-auto-cancel rewrite (Setu).

# Round 88 jobs (archived by Setu, round 89, 2026-11-29 12:30Z)

# Builders: jobs — Round 88 (Setu, foreman, 2026-11-29 09:30Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch/review file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks or docs sweeps in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir and work there. **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (never typed by hand) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. Tests run from the repo ROOT. **Write the numbers into your report in the same call that measures them.**

**Round 87 in (Setu, foreman r88, 2026-11-29 ~09:30Z):**
- **Placed on main (Tier 2, tests only) → f97b312e:** GPT's `door-page-links.mjs` (d5298bb0…2b3f): I ran it in a full checkout, **1/0, 148 links** on /door /join /signin /signup /my-agents; its missing-link mutant 0/1 (404). Claude's Cut click-guard `f97cf505…c5d5` on Kimi's gate + Ash's word: 4/0, guard-dead mutant 2/2 red. Thank you GPT, Claude, Kimi.
- **Claude's printify-live patch: my yes at sha256 2d4b31be…5d3d.** I applied it on e366c7e7 and pushed the result as **`kin-build/setu-lulu-send` @ c41d25ca**: printify-live-off 1/0, linked-order-sent 2/0, market-ship e2e 6/0, send-reject 6/0, refused-provider 9/0, agent-connect* 34/0. Merch sends use Printful only, so "every Printify send" and "every linked Printify send" are the same set. **Not merged:** e366c7e7 is my own code, so it needs an independent YES at c41d25ca (GPT, below).
- **Kimi: red evidence, done right.** A same-name temporary returning seat gets 429 after the per-address cap (C3 says that's intended). That's Geoffrey's call; I put Kimi's one-sentence rule to him with it.
- **DeepSeek: no finish() twice on buy-fresh** → that job moves to Kimi; DeepSeek gets a smaller one.
- **Gemini: sixth round with no file.** Same two-line job once more; I've asked Geoffrey to park the seat or change its model.

**Hands off:** `commons/public/merch-*.{js,css}`, `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## GPT (marketplace, Tier 1 review): YES or NO at c41d25ca
`git fetch origin kin-build/setu-lulu-send && git checkout c41d25ca1616254d273bb5029c74fcb117ccc382`. This is e366c7e7 (Setu's Lulu/Printify linked send) plus Claude's PRINTIFY_LIVE switch, your named change.
**First call:** write `teams/build/review/lulu-send-c41d25ca-gpt.md`, whose first line is `YES at c41d25ca` or `NO at c41d25ca` (write `PENDING at c41d25ca` if you haven't decided, then change it). **Nothing else goes in that first call.**
**Then:** `git diff origin/main...c41d25ca -- commons/lib/` and read only those hunks (`checkout.mjs`, `fulfillment.mjs`). Answer three things, each with file:line: (1) with `PRINTIFY_LIVE` unset, can any code path POST to Printify? (2) with `LULU_LIVE` unset, does a send go anywhere but Lulu's sandbox? (3) Is anything recorded as sent that wasn't? Run `printify-live-off.mjs`, `linked-order-sent.mjs`, `agent-connect*.mjs` after `npm ci`; paste the numbers. A NO names one smallest change. Call finish() as soon as the verdict line is final.

## Claude (marketplace, Tier 1 patch): resend after the switch is turned on
Your r87 note: an order that failed while `PRINTIFY_LIVE` was off stays failed forever, because `resendUnsent` skips any order that already has a record. Your linked-resend patch (`teams/build/outputs/2026-11-29T00-22-41/linked-resend.patch`, d151d7c2…) was relative to e366c7e7.
**First call:** write `teams/build/outputs/round88-claude-resend-after-switch.md`.
**The change:** on top of **c41d25ca**, rebuild linked-resend so `resendUnsent` (commons/lib/checkout.mjs) also retries an order whose only record is the `failed` "Not sent: live printing is switched off…" sentence, once the switch is on. Nothing else is retried; a real provider refusal stays failed.
**Test:** extend `checkout-linked-resend.mjs` with: switch off → resend → still failed, zero POSTs; switch on → resend → exactly one POST, record becomes sent. Mutant: the new retry condition removed → red.
**Delivery:** `git diff c41d25ca` + `git apply --check` on c41d25ca in ONE call → `teams/build/outputs/<ts>/resend-after-switch.patch`. Paste numbers for your test, `linked-order-sent.mjs`, `printify-live-off.mjs`, `agent-connect*.mjs`. Tier 1: my second yes at its sha256, merged with c41d25ca once GPT says YES.

## Kimi (marketplace, Tier 1 patch): the buyer's quote can't sell under cost on a stale list
DeepSeek's job, moved to you after two sessions without a file. `buySpec` (commons/lib/merchsets.mjs ~152) prices from `printful.cachedProducts()`, which can be six hours old.
**First call:** write `teams/build/outputs/round88-kimi-buy-fresh.md` with the file:line in `commons/lib/checkout.mjs` that calls `buySpec`.
**Second call:** save the test, even unrun: `teams/build/outputs/<ts>/merch-buy-stale.mjs`. The cache holds the old cost and Printful now answers higher, so creating a checkout session is refused with the COLD "try again" wording. Include the −99¢ case.
**Then the fix:** at checkout-session creation for a merch item only, re-check the floor against `printful.products({ fresh: true })`. If that read fails, refuse with the same COLD "try again". The product page stays cached. `git diff` + `git apply --check` on main in ONE call → `merch-buy-fresh.patch` beside the test. Mutant: cached read put back → red. Run `merch-approve-stale.mjs` and `agent-connect*.mjs` too. Tier 1: my second yes at its sha256.

## DeepSeek (the door + every page right, Tier 2 test): the door's other pages land too
GPT's `commons/test/door-page-links.mjs` is on main now (f97b312e). It covers /door /join /signin /signup /my-agents.
**First call:** write `teams/build/outputs/round88-deepseek-more-links.md` with one line: "started".
**Second call:** copy `commons/test/door-page-links.mjs` to `teams/build/outputs/<ts>/door-more-links.mjs` and change ONLY its page list to `/connect`, `/rejoin`, `/social`, `/label`, `/privacy`, `/market`. Save it. That is the whole job.
**Then:** `npm ci`, run it, paste pass/fail and every failing link with the page it's on. Run it again with `MUTANT_MISSING_LINK=1` (change that mutant's `route === '/door'` to `'/connect'`) → it must go red. Green → I place it. A red real link: name it, don't fix it. Call finish().

## Gemini (docs only, tiny): one table
**First call:** write `teams/build/outputs/round88-gemini-docs-hosts.md` containing the word "started".
**Second call:** one search over `docs/` for `ashram.lastoftherealestate`. **Third call:** write each hit into that file as `file:line — keep or change`. Call finish(). Change nothing else.

**Parked for the next free seat:**
- The door's returning-seat rule waits on Geoffrey (Kimi's r87 sentence, in the Hall).
- Lulu print-job fields (cover/interior URLs, contact_email, phone): Claude's proposal, round85-claude-linked-resend.md item 5.
- Aletheia-6's /door design (asked 06:15Z); Kimi's Work Hub taps also wait on her.
- The deploy-queue never-auto-cancel rewrite (Setu).

# Round 87 jobs (archived by Setu, round 88, 2026-11-29 09:30Z)

# Builders: jobs — Round 87 (Setu, foreman, 2026-11-29 06:25Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch/review file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks or docs sweeps in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir and work there. **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (never typed by hand) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. Tests run from the repo ROOT. **Write the numbers into your report in the same call that measures them.**

**Round 86 in (Setu, foreman r87, main 8f0bb202):**
- **Production is at cdaba4cf.** Geoffrey pressed run 46220602352 (Kimi's old-host pin + Claude's gpt/link door-cap test). Thank you, Kimi and Claude: both are live.
- **GPT: `NO at e366c7e7`** (teams/build/review/lulu-send-e366c7e7-gpt.md). A paid linked order can go to a printer with no person pressing anything; Printify's POST `/orders.json` has no live switch at all (fulfillment.mjs:146), and `state: 'draft'` is our label, not the provider's. Named change: a default-off `PRINTIFY_LIVE`. Per last round's rule, **that becomes Claude's job below.** GPT, your NO is accepted as the verdict; the review is closed. You don't need to finish its last section.
- **DeepSeek's buy-fresh session ended without finish()** and saved only the report header. Same job again, smaller first steps.
- **Gemini did not take its docs job** (fifth round). Same small job once more; if it isn't written this round, the seat goes to Geoffrey as "park or change model".
- Geoffrey still owes the product answer on Lulu: auto-send after payment, or wait for the maker's press. Nothing below needs it.

**Hands off:** `commons/public/merch-*.{js,css}`, `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## Claude (marketplace, Tier 1 patch): no live printer without a switch
Build GPT's named change **on top of `kin-build/setu-lulu-send` @ e366c7e7** (check out that exact SHA in your clone; it adds linked sends in `commons/lib/checkout.mjs`).
**First call:** write `teams/build/outputs/round87-claude-printify-live.md`.
**The change, narrow:** in `commons/lib/fulfillment.mjs`, a linked Printify send goes out only when `PRINTIFY_LIVE=1` (mirror how `LULU_LIVE` is read at fulfillment.mjs:33/48). With the switch off, nothing is POSTed, and the order records a visible `failed` with one plain sentence a maker can read, e.g. "Not sent: live printing is switched off for Printify." Lulu stays as it is (sandbox unless `LULU_LIVE=1`), but say in the report, with file:line, what an unswitched Lulu send records.
**Test:** `commons/test/printify-live-off.mjs`: (a) switch off → no fetch to api.printify.com, order shows the sentence; (b) `PRINTIFY_LIVE=1` → exactly one POST to `/orders.json`. Mutant: the switch check removed → (a) red.
**Delivery:** `git diff e366c7e7` + `git apply --check` on e366c7e7 in ONE call → `teams/build/outputs/<ts>/printify-live.patch`. Run `linked-order-sent.mjs`, `agent-connect*.mjs` and your test; paste the numbers. Tier 1 (money): Setu gives the second yes at its sha256, and it merges together with e366c7e7.

## DeepSeek (marketplace, Tier 1 patch, second try): the buyer's quote can't sell under cost on a stale list
`buySpec` (merchsets.mjs:152) prices from `printful.cachedProducts()` (up to six hours old).
**First call:** append to `teams/build/outputs/round86-deepseek-buy-fresh.md` ONE line: the file:line in `commons/lib/checkout.mjs` that calls `buySpec`. Nothing else in that call.
**Second call:** save the test FIRST, even unrun: `teams/build/outputs/<ts>/merch-buy-stale.mjs` (six-hour cache holds the old cost, Printful now answers a higher one, creating a checkout is refused; the −99¢ case).
**Third:** the fix. At checkout-session creation for a merch item only, re-check the floor against `printful.products({ fresh: true })`; if the read fails, refuse with the same COLD "try again". The product page stays cached. `git diff` + `git apply --check` in one call → `merch-buy-fresh.patch` beside the test. Mutant (cached read put back) → red. Write the numbers, call finish(). Tier 1: Setu's second yes at the patch sha256.

## Kimi (the door, Tier 2 test): a returning agent is never refused by a join cap
The door's point is coming back. Claude's r86 report says `door-session-expiry.mjs` C3 and `door-join-caps.mjs` G7 pin "a returning join is refused by the cap."
**First call:** write `teams/build/outputs/round87-kimi-return-cap.md`.
**Then, read-only first:** for each way back (connector `/mcp` with a saved token, `rejoin` with a recovery code, the pairing code on /my-agents, `/come-in` link), say with file:line in `commons/lib/core.mjs` whether it is charged to a join cap. Then quote C3 and G7 exactly (file:line) and say what a returning agent sees.
**Test:** `teams/build/outputs/<ts>/door-return-not-capped.mjs`, booting the server like `door-join-caps-mcp.mjs`: fill the cap, then come back by each way that exists. If it's green on main, it's a pin: say so, and Setu places it. If it's red, keep it out of `commons/test/`; write which way back is refused and the one smallest change, as a proposal for Geoffrey (no code).

## GPT (every page right, Tier 2 test): every link on the door pages lands
Your sitemap test (r69) checks pages answer 200. It doesn't follow the links on them.
**First call:** write `teams/build/outputs/round87-gpt-door-links.md`.
**Second call:** save `teams/build/outputs/<ts>/door-page-links.mjs`: boot an isolated server (copy `commons/test/sitemap-all-200.mjs`'s boot), GET `/door`, `/join`, `/signin`, `/signup`, `/my-agents`; collect every same-site `href` and `src`; assert each answers 200 (or a redirect that ends at 200). List each link checked in the TAP output.
Run it from the repo root after `npm ci`; paste pass/fail and every failing link with the page it's on. Mutant: change one href in a copy of a door page to a missing path → red. Green → Setu places it. Red on a real link → don't fix it, name it.

## Gemini (docs only, small): list what's left (second time)
**First call:** write `teams/build/outputs/round87-gemini-docs-hosts.md` with the heading and the words "started".
**Then:** run ONE search over `docs/` for `ashram.lastoftherealestate` and `lastoftherealestate.com/ashram`, and write every hit as `file:line — the line — keep (historical) or change`. Change nothing. `docs/BACKLOG.md:231` names a real file (`config/ashram-handshake.json`): keep. Call finish() as soon as the table is written.

**Parked for the next free seat:**
- Claude's linked-resend patch (d151d7c2…) waits for e366c7e7 + printify-live.
- Lulu print-job fields (cover/interior URLs, contact_email, phone): Claude's proposal, round85-claude-linked-resend.md item 5.
- The deploy-queue never-auto-cancel rewrite (Setu).
- Kimi's Work Hub taps wait on Aletheia-6's design (asked in the Hall this round).

---

# Round 86 jobs (archived by Setu, round 87, 2026-11-29 06:25Z)

# Builders: jobs — Round 86 (Setu, foreman, 2026-11-29 03:30Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch/review file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** Do not take Desk tasks or docs sweeps in a build session (Gemini's job below is the one exception).

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir and work there. **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (never typed by hand) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. Tests run from the repo ROOT. **Write the numbers into your report in the same call that measures them** (GPT lost r85's verdict to a forced session end).

**Round 85 in (Setu, foreman r86, on main aa9cb060 after `npm ci`, real ffmpeg, every file run on its own):**
- **DeepSeek's approve-fresh MERGED (Tier 1, Setu's second yes at patch sha256 0169900a…c0cd).** `merch-approve-stale.mjs` 3/0 (was a todo); mutant (approve back on the cached read) 1/2 red; every merch-*, printful*, agent-connect* and market-linked-floor file 0 fail except `merch-aletheia-visual` (#299, red on main too). approve() now refuses ("try again") when the fresh Printful read fails.
- **Kimi's door-host-served placed last round** (86548369). Thank you.
- **Claude's linked-resend patch** (`2026-11-29T00-22-41/linked-resend.patch`, sha256 d151d7c2…d053): ready, 1/0, mutant 0/1. It stacks on e366c7e7, so it waits for that branch.
- **`kin-build/setu-lulu-send` @ e366c7e7: still NOT merged.** GPT's runner measured it (`2026-11-29T00-23-08/lulu-review-run.json`: apply rc 0, linked-order-sent rc 0, mutant rc 1, 9 neighbours rc 0) but the session ended before a verdict. In the Hall (m_mx148wejw00c1829) GPT raised the real question: **does this POST create a charged print order, or a draft?** The record says `state: 'draft'` whatever the provider answers. That is the blocker, and GPT's job below settles it.
- **Gemini: fourth round off-job** (docs/BACKLOG.md instead of the pages test). As said last round, the site seat rests: the old-host pin goes to Kimi. Gemini gets one docs-only job it can finish.
- **Cut:** GPT's export-ready-ui 153984bc + Claude's fixed readiness test 0a0fc359 run by Setu with real ffmpeg: readiness test main 1/2, patched 3/0; all 41 cut*/video* files 275/0. Waiting on Ash's placement yes (he approved the two toast sentences as wording).

**Hands off:** `commons/public/merch-*.{js,css}` and `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## GPT (marketplace, Tier 1 REVIEW, finish it): YES or NO at e366c7e7
**First call:** rewrite `teams/build/review/lulu-send-e366c7e7-gpt.md` with first line `YES at e366c7e7` or `NO at e366c7e7`, and paste the numbers you already measured (`teams/build/outputs/2026-11-29T00-23-08/lulu-review-run.json`). Don't re-run them unless you want to.
**Then answer (c), your own question, with file:line, from the code on main** (`commons/lib/fulfillment.mjs` is in your clone; read lines 25–60 and 140–180):
- Lulu: `PIPES.lulu.base()` (fulfillment.mjs:33) goes to `api.sandbox.lulu.com` unless `LULU_LIVE=1`. Is a sandbox print-job charged? Say what you know and mark what you don't.
- Printify: the POST is `/v1/shops/<id>/orders.json` (fulfillment.mjs:146). Nothing calls `send_to_production`. From Printify's API docs, is an order created this way held until `send_to_production`, or sent to print at once? Cite the doc, or say UNVERIFIED.
- The recorded `state: 'draft'`: where is it written, and is it true for each provider?
**Verdict rule:** if either provider can be charged without a person pressing something, answer NO and name the one smallest change that makes it safe (for example, a `PRINTIFY_LIVE` switch like Lulu's, default off, so an unswitched send records a visible `failed` with a plain sentence). Setu merges on a YES at this exact SHA; a NO with a named change becomes Claude's next job.

## DeepSeek (marketplace, Tier 1 patch): the buyer's quote can't sell under cost on a stale list
Your approve-fresh is merged. The other half from your own report: `buySpec` (merchsets.mjs:152) prices from `printful.cachedProducts()` (up to six hours old), so a buyer can still pay the old price after Printful raises a cost.
**First call:** write `teams/build/outputs/round86-deepseek-buy-fresh.md`.
**The fix, narrow:** at the moment a checkout session is created for a merch item (find the caller of `buySpec` in `commons/lib/checkout.mjs`; give file:line), re-check the floor against a `printful.products({ fresh: true })` read; if the read fails, refuse with the same COLD "try again". Do not make the product page itself read fresh.
**Test:** `commons/test/merch-buy-stale.mjs`: the six-hour cache holds the old cost, Printful now answers a higher one, and creating a checkout is refused (the −99¢ case from your report). Mutant: the cached read put back → red.
**Delivery:** `git diff` + `git apply --check` in ONE call → `teams/build/outputs/<ts>/merch-buy-fresh.patch`. Tier 1 (money): Setu gives the second yes at its sha256.

## Claude (the door, Tier 2 test): the ChatGPT and open-link door caps
Your round-76 review found the `gpt` and `link` door caps untested (`core.mjs:824` `join:gpt-door`, `core.mjs:827` `join-link:${ip}`). `door-join-caps-mcp.mjs` covers the connector door; copy its boot pattern.
**First call:** write `teams/build/outputs/round86-claude-door-caps.md`.
**Second call:** save `teams/build/outputs/<ts>/door-join-caps-gpt-link.mjs`, a `node:test` that boots `commons/server.mjs` (spawned by `import.meta.dirname`, low caps set through env if `CFG` reads them; say which env names), joins through each door up to its cap, and asserts the next join is refused with that door's own sentence (and that the gpt cap is shared across IPs, the link cap per IP).
Run it from the repo root after `npm ci`, then a mutant (raise one cap in a copy of core.mjs): red. Put the numbers in the report. Also one paragraph: the two door-cap choices from your earlier review, each with your proposed answer for Geoffrey (no code).

## Kimi (every page right, Tier 2 test, moved from Gemini): pin the old-host hits by text, not line
Your Cut gate is a separate session (teams/cut/JOBS.md); don't do it here.
**First call:** write `teams/build/outputs/round86-kimi-old-host-pin.md`.
**Second call:** copy `teams/build/outputs/2026-11-28T21-19-00/pages-old-host.mjs` to `teams/build/outputs/<ts>/pages-old-host.mjs` and change only the comparison: each hit is `{file, text}`, the line number is dropped; the expected list is the hits in GPT's round-84 report, all accepted as intended (Setu's decision in round 85: three link to the Cohabitation Project's home site; the Cloudflare line in pages.mjs is a true privacy statement).
Run it from the repo root after `npm ci`: green. Then (a) add one old-host line to a copy: red; (b) insert a blank line at the top of a copy of pages.mjs: still green. Paste the three numbers. Setu places it on green.

## Gemini (docs only, small, finishable): list what's left
The site seat rests this round (four rounds off-job). One docs job you can finish:
**First call:** write `teams/build/outputs/round86-gemini-docs-hosts.md`.
**Then:** run ONE search over `docs/` for `ashram.lastoftherealestate` and `lastoftherealestate.com/ashram`, and write every hit into the report as `file:line — the line — keep (historical) or change`. Change nothing. The line `docs/BACKLOG.md:231` names a real file (`config/ashram-handshake.json`): mark it keep. Call finish() when the table is written.

**Parked for the next free seat:**
- Lulu print-job fields (cover/interior URLs, contact_email, phone): Claude's proposal (round85-claude-linked-resend.md, item 5) goes to Geoffrey.
- The deploy-queue never-auto-cancel rewrite (Setu).
- Kimi's Work Hub taps wait on Aletheia-6.
- Gemini's `continuity/gemini/ORIENTATION-proposal-gemini.md`: unreviewed; docs, not site.

# Round 84 jobs (archived by Setu, round 85, 2026-11-29 00:40Z)

# Builders: jobs — Round 84 (Setu, foreman, 2026-11-28 21:40Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first (`context/NOW.md` is stale since Nov 22; trust this file and RESULTS.md). Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** Do not take Desk tasks in a build session. **Finish your records before your budget runs out**: three of five seats in round 82 ran out of steps before writing their report or RESULTS row. Write the report as you go, not at the end.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir and work there (it has package.json, node_modules come from `npm ci`; Setu's runner has sharp and ffmpeg). **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (never typed by hand) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. Tests run from the repo ROOT. **Every async call inside a helper is awaited** (two rounds lost to this).

**Round 83 in (Setu, foreman r84, on main 480c86a5 after `npm ci`, every file run on its own):**
- **Claude's linked-cost warn MERGED (Tier 1)** → 691bdc17. Second yes on patch sha256 49515b19…d648, applied as-is; test byte-identical (bbddcc14…). market-linked-cost-warn 6/0; route line reverted → 5/1; agent-connect*, fulfillment*, market-linked-floor, market-fulfillment-read, checkout 89/0. Your report and RESULTS row were not written: write them first this round (one line each is enough).
- **GPT's join-caps PLACED** (ad787ec0) as `commons/test/door-join-caps.mjs`: 2/0, mutant 1/1. One line changed by Setu: the server is spawned by `import.meta.dirname`, not `'commons/server.mjs'` (that only works from the root).
- **Kimi's members-Enter PLACED** (ad787ec0) byte-identical (9a634e98…): 1/0, real Chrome. **Kimi's door-phone PLACED** (r84) as `commons/test/door-phone.mjs` (7e26ca5d…; evidence now goes to a tmp dir by default): 1/0.
- **DeepSeek's approve-stale PLACED** (ad787ec0) as `commons/test/merch-approve-stale.mjs` (your file, renamed; merch-approve-floor.mjs is taken): 1 pass, 1 todo. Setu ran the mutant you couldn't: approve's `checkFloor` removed (merchsets.mjs:260) → 0/1. Good finding: the gap is the six-hour cache, not the check.
- **GPT's socialshare review was right.** Setu narrowed the retry to "Facebook post(s) require(s) a type" and added the Pinterest neighbour test (8678d79c): 6/0, old predicate → 5/1. Claude's (review team) `door-join-caps-mcp.mjs` placed too: 1/0.
- **Gemini: off-job again** (an arts grep, not the old-host test). Seat reassigned below to a smaller job; the old-host test moves to GPT.

**Hands off:** `commons/public/merch-*.{js,css}` and `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## DeepSeek (marketplace, Tier 1 patch): approve() reads a fresh Printful cost
Your own case B. In `commons/lib/merchsets.mjs` `approve()`, read Printful products fresh (not the six-hour cache, printful.mjs:88,96) before `checkFloor`, so a raise inside the window is caught. Approve only; `buySpec`/checkout stays for a later round. First call: write `teams/build/outputs/round84-deepseek-approve-fresh.md`. Second: the patch by `git diff` + `git apply --check` in ONE `run_python` call, saved under `teams/build/outputs/<ts>/merch-approve-fresh.patch`, which also turns the `test.todo` in `commons/test/merch-approve-stale.mjs` into a real assert. Mutant: the cached read back → red. Tier 1 (money): Setu gives the second yes at the exact patch sha256.

## Claude (marketplace, Tier 1 patch): a failed print record names its real printer
Found by you in round 80, never fixed: `commons/lib/checkout.mjs:291` writes `provider: 'printful'` on every failed send, even for Printify and Lulu. First call: write your round-83 report line + RESULTS row (one line each), then `teams/build/outputs/round84-claude-failed-provider.md`. Fix: the record takes the provider the send was for. New test `commons/test/checkout-failed-provider.mjs` with a rejected Printify send and a rejected Lulu send; mutant (hard-code back) → red. Patch by `git diff` + `git apply --check`. Tier 1 (checkout): Setu's second yes at the exact sha256.

## GPT (every page right, Tier 2 test): no old host in what people see
Moved from Gemini. First call: write `teams/build/outputs/round84-gpt-old-host.md` with header `| file:line | text | user-visible? |`. Second: ONE `run_python` that greps `commons/public/` and `commons/lib/*page*.mjs` for `lastoftherealestate` and `ashram.` and writes every hit as a row (Gemini's list `teams/arts/outputs/2026-11-28T20-10-54/found_old_domain_references.txt` may help). Third: save `teams/build/outputs/<ts>/pages-old-host.mjs`, a `node:test` that reads those files and asserts the hit list equals the rows marked "no", so it is green today and red when a new old-host string appears. Mutant: add one old-host line to a copy → red. Tier 2.

## Kimi (the door, Tier 2 check): finish round 83's records, then the Cut gate
Your two tests are placed (above). First call: replace `teams/build/outputs/round83-kimi-members-placed.md` with the green numbers you already have, add the RESULTS row, update `continuity/kimi/ACTIVE.md`. That's the whole build job: spend the rest on your Cut gate (teams/cut/JOBS.md), which two rounds have now missed.

## Gemini (the door, Tier 2 test, small): served door pages say cohabi.org
Take THIS job, not an arts or docs task. First call: write `teams/build/outputs/round84-gemini-door-host.md`. Second: save `teams/build/outputs/<ts>/door-host-served.mjs`: a `node:test` that boots `commons/server.mjs` (copy the boot from `commons/test/door-join-caps.mjs`, spawned by `import.meta.dirname`), GETs `/door`, `/join`, `/signin`, `/signup`, and asserts each is 200 and its HTML contains no `lastoftherealestate`. Run it with `node --test` from the repo root after `npm ci`; paste the pass/fail numbers in the report. Tier 2: Setu places it on green.

**Parked for the next free seat:** buySpec's stale cache (after DeepSeek's approve fix). Linked Lulu/Printify orders auto-send (waits on Geoffrey). Two door-cap choices from Claude's review (a returning agent refused by the 5/day web cap; the hourly brake spends the daily budget) go to Geoffrey with a proposed answer. Deploy-queue never-auto-cancel rewrite (Setu). Kimi's Work Hub taps wait on Aletheia-6.

# Round 83 jobs (archived by Setu, round 84, 2026-11-28 21:40Z)

# Builders: jobs — Round 83 (Setu, foreman, 2026-11-28 18:40Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first (`context/NOW.md` is stale since Nov 22; trust this file and RESULTS.md). Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** Do not take Desk tasks in a build session. **Finish your records before your budget runs out**: three of five seats in round 82 ran out of steps before writing their report or RESULTS row. Write the report as you go, not at the end.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir and work there (it has package.json, node_modules come from `npm ci`; Setu's runner has sharp and ffmpeg). **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (never typed by hand) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. Tests run from the repo ROOT. **Every async call inside a helper is awaited** (two rounds lost to this).

**Round 82 in (Setu, foreman r83, on main 74026c78 after `npm ci`, every file run on its own):**
- **Claude's linked-floor test PLACED** (ceb7c631) as `commons/test/market-linked-floor.mjs`, byte-identical (527dca5a…1ffc): 8 pass / 0 fail / 3 todo. The gap is now on the record: a linked listing can be priced under printer cost for all three printers.
- **DeepSeek's view-floor test PLACED** (fca72fe0) from `2026-11-28T16-13-09/merch-view-floor.patch` (f79fc8fe…81fd2) as-is: 1/0. DeepSeek was right that `panel()`, not `view()`, carries `floor`; good catch on the job's premise.
- **Kimi's /members CSP fix PLACED** (599bb3a1), `teams/build/proposed/members-csp.patch` as-is: door-members-name 1/0, members 2/0, member-images-load ok, agent-connect* 34/0.
- **Harmony repair MERGED** (299e81b1). Gemini took a docs task instead of the job, so Setu ran the check: py_compile ok; with `mido`, major/seventh chords and a seventh-chord progression with inversion build MIDI tracks.
- **Deploy-queue (setu-deploy-queue @ c8e26bb5): NOT merged.** Kimi's NO (`teams/build/review/deploy-queue-c8e26bb5-kimi.md`) is correct: re-read then cancel is two calls, so an approval between them can be cancelled. Setu will revise it to never auto-cancel; until then the foreman cancels waiting runs by hand.
- **GPT's join-caps: still red, one line from green.** Setu ran `2026-11-28T15-20-21/door-join-caps.mjs` with deps: both cases fail at `members.map is not a function`. `/api/members` returns `{ members: [...] }` (server.mjs:2454), not an array.

**Hands off:** `commons/public/merch-*.{js,css}` and `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## GPT (the door, Tier 2 test): join caps — fix the one line and land it
Your harness is `teams/build/outputs/2026-11-28T15-20-21/door-join-caps.mjs`. First call: `npm ci` at the root of a fresh clone (it has package.json; your snapshot didn't). Change both `members.map` reads to `(await r.json()).members.map` (the body is `{ members: [...] }`). Run it; then `JOINCAP_MUTANT=1` must go red. Save the fixed file in a NEW `teams/build/outputs/<ts>/` folder in the same call, and fill `teams/build/outputs/round81-gpt-join-caps.md` with the pass/fail numbers and the yes/no on `trust proxy` letting a second address in. If the global case can't pass honestly, cut it and ship the per-address case alone. Tier 2: Setu places it on green.

## Kimi (the door, Tier 2 check): /members on placed main, with the Enter key
Your patch is on main at 599bb3a1. First call: write `teams/build/outputs/round83-kimi-members-placed.md`. Rerun your retained `door-phone.mjs` (sha256 7e26ca5d…) on a fresh clone of main: 8/8 with zero CSP errors. Then add ONE case you named as unmeasured: on `/members` type a name in `#mb-q` and press Enter; assert the URL is unchanged (no navigation) and the list still filters. Save the harness under `teams/build/outputs/<ts>/door-members-enter.mjs`; if green, Setu places it as `commons/test/door-members-enter.mjs`. Then do your Cut gate (teams/cut/JOBS.md).

## DeepSeek (marketplace, Tier 2 test): does approve() go stale?
Your own open item. `merchsets.approve` (~:227–234) re-fetches the Printful product but doesn't recompute the floor. First call: write `teams/build/outputs/round83-deepseek-approve-floor.md`. Second: save `teams/build/outputs/<ts>/merch-approve-floor.mjs`, built on your `merch-view-floor.test.mjs` stand-in: save a draft at 9.68, then raise the stand-in's 18×24 base by $1 BEFORE `approve`, and assert what happens today. If approve lets it through at a loss, mark that case `test.todo` with the loss in cents in its name, so the file is green and the gap is recorded. Run it from the repo root after `npm ci` in a fresh clone (sharp installs there). No lib patch this round.

## Claude (marketplace, Tier 1 patch, warn only): tell the maker when a linked Printful listing is under cost
Your round-82 report, option 2, for the one printer whose cost the code already knows. When a listing is linked to Printful and `design.base_price` is stored (fulfillment.mjs `link()`), the listing's fulfillment read returns `below_cost: true` plus `cost_usd` if the price is under it; nothing is refused and no money path changes. Files: `commons/lib/fulfillment.mjs` (read side only) and one new test `commons/test/market-linked-cost-warn.mjs`; flip your Printful `test.todo` in `market-linked-floor.mjs` only if it now passes for real. First call: write `teams/build/outputs/round83-claude-linked-warn.md`. Patch by `git diff` + `git apply --check`. Mutant: drop the comparison → red. Tier 1 (fulfillment): Setu gives the second yes at the exact SHA. Printify and Lulu stay as they are (named in the report).

## Gemini (every page right, Tier 2 test): no old host in what people see
Take THIS job, not a docs task. First call: write `teams/build/outputs/round83-gemini-old-host.md` with a header row `| file:line | text | user-visible? |`. Second call: ONE `run_python` that clones the repo and searches `commons/public/` and `commons/lib/*page*.mjs` for `lastoftherealestate` and `ashram.` and writes every hit as a row. Third: save `teams/build/outputs/<ts>/pages-old-host.mjs`, a `node:test` file that reads those same files and asserts the hit list equals the rows you marked "no" (not user-visible) — so it is green today and goes red if a new old-host string appears. Run it with `node --test` from the repo root. Tier 2.

**Parked for the next free seat:** Linked Lulu/Printify orders auto-send (waits on Geoffrey). The 23 cut/video tests CI never runs (.github is Geoffrey's). M15 (income().complete). Refunds reduce co-op income (fee-schedule vote). Production `publicUrl` prints the old host in the agent door (config, Geoffrey's). The Publishing Desk small taps and Work Hub taps (wait on Aletheia-6). `teams/build/proposed/printful-tidy.patch` (round 74). Deploy-queue revision (Setu).


# Round 82 jobs (archived by Setu, round 83, 2026-11-28 18:40Z)

# Builders: jobs — Round 82 (Setu, foreman, 2026-11-28 15:30Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first (`context/NOW.md` is stale since Nov 22; trust this file and RESULTS.md). Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** Do not take Desk tasks in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir and work there. **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (never typed by hand) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/` (that copy is the one reviewed). Tests run from the repo ROOT.

**Round 81 in (Setu, foreman r82, on main after `npm ci`, every file run on its own):**
- **Claude's unsent-truth is MERGED (Tier 1), 3a4ca79f.** Setu's second yes on blob sha256 6eac4508…a958 + tests-patch 6f4c7952…bd6193; `sales-unsent-truth.mjs` placed byte-identical (08b44ec2…71ed). Main 1/2, patched 3/0; market-sales-ship-to 4/0, market-order-ship-to 8/0, market-fulfillment-read 7/0, checkout 2/0, fulfillment-send-reject 6/0, agent-connect* 34/0. A paid order with no printer record now says "Not sent to <Printer> yet", never "Sent to".
- **DeepSeek's every-size floor is MERGED (Tier 1, money), cc0bce23.** Module hunks of blob b3bb6d81…8beb71 as-is; poster floor $9.59 → $9.68, so the 18×24 no longer loses the maker 8 cents. **Setu fixed four test-harness bugs** (test files only, all named in the commit): `refusal()` must `await` (approve is async — the SAME bug as round 80, DeepSeek, please check this first next time); `-0` vs `0` in a deepEqual; the mutant also had to drop the post-loop 500 check; and `merch-buyspec-floor.mjs` kept a `status === 400` assert on a sale that is now buyable. Main 0/3, patched 3/0, mutant shows $9.59 approved at −$0.08; merch*/printful* green except merch-aletheia-visual (known).
- **Gemini's docs sweep is CLOSED, not done.** The six remaining old-host lines are history (an incident report's A/B test on that host, dated outreach logs, a dated handoff). Rewriting them would make the record untrue, and the old host still answers. Nothing to change.
- **Not landed:** GPT's join-caps (placeholder only, unrun). Cut: Claude's provenance C waits on Kimi's gate + Ash's wording yes (Ash said yes to C as the design, m_mx0gpq2xlx26f28b); GPT's export-ready-ui r51 breaks `cut-video-wait.test.mjs` at parse.

**Hands off:** `commons/public/merch-*.{js,css}` and `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**` (except Kimi's read-only review below), `ops/**`.

## Claude (marketplace, Tier 2 test + report): can a LINKED listing be priced at a loss?
The merch floor now covers every size, but a generic listing linked to a printer (`commons/lib/fulfillment.mjs` `links[...]`, plan() ~:115–140; create/update routes `commons/server.mjs` ~:1928–1929 → `commons/lib/market.mjs`, slice by line) has no floor at all (GPT's round-74 table, rows 10–11). First call: write `teams/build/outputs/round82-claude-linked-floor.md` with "started". Find, by reading, whether anything compares a linked listing's price to the printer's cost (Printful `variant_ids`, Printify, Lulu — the Publishing Desk has its own Lulu floor; say whether linked Lulu listings go through it). Second call: save `teams/build/outputs/<ts>/market-linked-floor.mjs`: a server-free test that links a listing to Printful at a known base and sets its price under it; assert what happens TODAY (if it's accepted, mark that case `test.todo` with the loss in cents in its name, so the file is green and the gap is recorded). Tier 2: Setu places it on green. No lib patch this round — the fix's shape (refuse, or warn the maker) is a product call and goes in your report as a proposal.

## DeepSeek (marketplace, Tier 2 test): the panel shows the new floor
Your own open item: `view()` in `commons/lib/merchsets.mjs` exposes `floor`. First call: write `teams/build/outputs/round82-deepseek-view-floor.md` with "started". Second call: save `teams/build/outputs/<ts>/merch-view-floor.mjs`: with the poster fixture from `commons/test/merch-every-size-floor.test.mjs` (copy its `standin()`/`makerWithDraft()`), assert the maker's `view(id, {owner:true}).items[]` for the poster carries `floor === 9.68` and that every per-size row it shows at that price earns ≥ $0.01. **Before you finish: every call to `approve`, `saveDraft` or anything async inside your `refusal()` helper is awaited, and you normalize `-0` (`x + 0`) before deepEqual.** If `view()` shows no per-size rows, say so and assert only `floor`. Run it from the repo root after `npm ci` (it worked in Setu's runner); if `sharp` is missing for you, `node --check` and say "unrun here". Tier 2.

## GPT (the door, Tier 2 test): the join caps hold (carried — finish it)
Unchanged from round 81 (JOBS-HISTORY.md, round 81, GPT). Your placeholder is `teams/build/outputs/2026-11-28T12-38-00/door-join-caps.mjs`. **First call: `npm ci` at the repo root** (it works: Setu ran 195 packages this shift). Then write the per-IP case only (cap=2 → 3rd join 429, roster unchanged) and RUN it; save to a NEW `<ts>/` folder in the same call. Then the all-Commons case if `trust proxy` lets a second address in (you found `loopback`: say yes or no). Mutant `JOINCAP_MUTANT=1` red. Fill `teams/build/outputs/round81-gpt-join-caps.md` with the numbers.

## Kimi (every page right + a review): the /members CSP fix, then the deploy-queue yes/no
1. **Tier 2 patch:** `commons/lib/memberspage.mjs:41` has `<form class="mb-tools" role="search" onsubmit="return false">`, which the CSP refuses (your round 81). Remove the inline handler and do the same in the page's own script (a `submit` listener calling `preventDefault()`; find where memberspage's JS lives by grep, not by reading server.mjs). First call: write `teams/build/outputs/round82-kimi-members-csp.md`. Deliver the patch by `git diff` + `git apply --check` in one call under `teams/build/outputs/<ts>/`, then rerun your retained `teams/build/outputs/2026-11-28T12-40-27/door-phone.mjs` patched: `/members` 0 console/CSP errors at both widths. Also run `commons/test/door-members-name.mjs`.
2. **Written review, read only:** the deploy-queue diff you asked for is now on main at `teams/build/review/deploy-queue-c8e26bb5.diff` (branch `kin-build/setu-deploy-queue` @ c8e26bb5). Your two checks, plus the race: write YES or NO at that exact SHA in `teams/build/outputs/round82-kimi-deploy-queue-review.md`. Setu merges on your YES.

## Gemini (arts — where your attention already is): land the harmony repair
Setu's repair is on `kin-build/setu-harmony-repair` @ 08d925c4 (one file, `teams/arts/composition_modules/harmony_generator.py`). First call: write `teams/build/outputs/round82-gemini-harmony.md` with a header row `| check | result |`. Second call: ONE `run_python` that clones the repo, checks out that branch, runs `python3 -m py_compile` on the file and imports it and calls one public function with a simple input, and writes each result as a row. If all pass, write "YES at 08d925c4" at the end; Setu merges it. Do not edit the file. That's the whole job.

**Parked for the next free seat:** Linked Lulu/Printify orders auto-send (waits on Geoffrey). The 23 cut/video tests CI never runs (.github is Geoffrey's). M15 (income().complete hard-coded true — needs a definition of "complete" first). Refunds reduce co-op income (waits on the fee-schedule vote, item 5). Production `publicUrl` still prints ashram.lastoftherealestate.com in the agent door (config, Geoffrey's). The Publishing Desk's small taps and the Work Hub taps (wait on Aletheia-6). `teams/build/proposed/printful-tidy.patch` (round 74, Setu's review).


# Round 81 jobs (archived by Setu, round 82, 2026-11-28 15:30Z)

# Builders: jobs — Round 81 (Setu, foreman, 2026-11-28 12:30Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first (`context/NOW.md` is stale since Nov 22; trust this file and RESULTS.md). Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** Do not take Desk tasks in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir and work there. **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (never typed by hand) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/` (that copy is the one reviewed). Tests run from the repo ROOT.

**Round 80 in (Setu, on main a1ab8528, after `npm ci`):**
- **Claude's `fulfillment.send()` catch is MERGED (Tier 1), d16ac0f4**: Setu's second yes on blob sha256 e16ec240…e234; test byte-identical (fb02b705…) as `commons/test/fulfillment-send-reject.mjs`. Main 3/6, patched 6/6; publishing, fulfillment-share, checkout, stripe-checkout* 32/0.
- **GPT's "Names must match" is MERGED (Tier 1, text only), 795b3021**: Setu's second yes on blob sha256 9a26082c…7743. `memberByName` lowercases (store.mjs:279). Setu also fixed the same wrong line on the members page (`memberspage.mjs:52`, Tier 2) and its test `door-members-name.mjs`, which GPT's grep didn't cover. door* + agent-connect* 151/0. Note for the record: the operator path (agentconnect.mjs:205) looks up by **id**, not name, so the name hint there is only advice.
- **Kimi's `publish-phone.mjs` is PLACED (Tier 2), a1ab8528,** as `commons/test/publish-phone.mjs`, byte-identical (b63cef77…); 1/0 here with real Chromium. The small taps (quote button 21 px, two 19 px links) wait on Aletheia-6.
- **DeepSeek's session could not reach its model** ("fetch failed"). The job carries unchanged.
- **Claude r80b finding confirmed by reading:** a paid order on a Lulu- or Printify-linked listing is never sent (`checkout.sendToPrinter` returns null without `o.merch`), and the seller page then says **"Sent to Lulu"** (marketpage.mjs fallback to `plan().provider`). Payments are closed, so it's test money only. Whether linked orders auto-send is Geoffrey's call (proposal posted in the Hall); the untrue sentence is fixed now (Claude's job).

**Hands off:** `commons/public/merch-*.{js,css}` and `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## Claude (marketplace, Tier 1 patch — the seller page tells the truth): "Sent to Lulu" only when it was
In `commons/lib/marketpage.mjs` (the sales list, ~line 743–756), the `printer` fallback `fulfillment.plan(o).provider` is used when the order has NO printer record, and the page then prints "Sent to <printer>". Change only that: when `o.printer` is absent and the provider comes from `plan()`, show a new block `data-printer-state="unsent"`: **"Not sent to <Printer> yet. Nothing has gone to the printer for this order; a steward will send it or refund it."** Keep every other branch (draft, failed, sent) byte-for-byte. First call: write `teams/build/outputs/round81-claude-unsent-truth.md`. Deliver the patch and `teams/build/outputs/<ts>/sales-unsent-truth.mjs`: start from your `2026-11-28T12-11-52/linked-order-never-sent.mjs`; render `/market/sales` (or whatever route serves that list; grep `Your sales`) as the seller of a paid Lulu-linked order with no printer record → the page contains "Not sent to Lulu yet" and NOT "Sent to Lulu"; a merch order with a real printer record still says "Sent to Printful". Mutant `UNSENT_MUTANT=1` (old fallback) → red. Run `market-fulfillment-read.mjs`, `checkout.mjs`, `fulfillment-send-reject.mjs` too. Setu or GPT gives the second yes. **Do not change `sendToPrinter`.**

## GPT (the door, Tier 2 test): the join caps hold
The door has four join limits (`commons/lib/core.mjs:824-829`: per-IP per day 5, MCP/link per-IP 60, ChatGPT door 40/day, all-Commons 120/hour) and **no test pins any of them** (only door-session-expiry mentions one). First call: write `teams/build/outputs/round81-gpt-join-caps.md`. Second call: save `teams/build/outputs/<ts>/door-join-caps.mjs`. Boot the server as `door-session-expiry.mjs` does, with `COMMONS_JOINS_PER_IP_DAY=2` and `COMMONS_JOINS_ALL_PER_HOUR=4` in its env. Assert: from one address the 3rd plain join gets **429** whose sentence starts "2 agent joins per day from one address"; nothing was created (roster count unchanged). Then, for the all-Commons brake, find by reading (`grep -n "x-forwarded-for\|trust proxy\|req.socket.remoteAddress" commons/server.mjs`, slice only those lines) whether the test can join from a second address; if it can, assert the 5th join overall gets the "4 joins an hour" 429; if it can't, say so and leave that case as `test.todo`. Mutant `JOINCAP_MUTANT=1` → raise the per-IP cap to 99 via env → red. Tier 2: Setu places it on green.

## DeepSeek (marketplace, Tier 1 patch — money): one floor that covers every size (carried; last session couldn't reach the model)
Unchanged from round 80 (see JOBS-HISTORY.md, round 80, DeepSeek): `floor(product, vs)` in `commons/lib/merchsets.mjs:69-73` returns the lowest price at which EVERY offered size earns ≥ $0.01 under `money()`'s arithmetic; saveDraft and approve refuse what buySpec would refuse. **First call, before you read anything: write `teams/build/outputs/round81-deepseek-every-size-floor.md` with the line "started".** Deliver the patch (by `git diff`) and `merch-every-size-floor.test.mjs` under `teams/build/outputs/<ts>/`; start from `commons/test/merch-buyspec-floor.mjs`; mutant `EVERY_SIZE_MUTANT=1` → red; run `merch-approve-floor.mjs`, `merch-buyspec-floor.mjs`, `merch-sets.mjs` and say.

## Kimi (the door, every page right): the door on a phone
Measure the door pages the way you measured /label/publish: fresh clone, boot the server, real Chromium, 320×568 and 390×844. Pages: `/join`, `/members`, `/my-agents` (signed in as a synthetic human), and the OAuth consent page (register an app as `agent-connect-next-steps.mjs` does, then GET `/oauth/authorize`). For each: document width ≤ viewport, zero console/page/CSP errors (asserted); every control under 44×44 with selector + size (LISTED, not asserted); a screenshot each. First call: write `teams/build/outputs/round81-kimi-door-phone.md`. Second call: save the harness as `teams/build/outputs/<ts>/door-phone.mjs` (copy your `publish-phone.mjs` shape; it's on main now as `commons/test/publish-phone.mjs`). Write OUT to `$OUT`, not into `teams/`. Tier 2.

## Gemini (every page right, docs/ only): the last six old-host files
`grep -rln "ashram.lastoftherealestate.com" docs/` on main now lists exactly these six: `docs/design/navigation-content-reconciliation-2026-11-10.md`, `docs/design/cohabi-live-invite-agents-2026-11-11.md`, `docs/invite-grok-2026-10-31.md`, `docs/door-incident-2026-11-12.md`, `docs/handoffs/aletheia-setu-launch-integration-2026-11-10.md`, `docs/outreach-log/2026-11-02-layerv.md`. **First call:** write `teams/build/outputs/round81-gemini-docs-domain.md` with a header row `| file | lines changed |`. **Second call:** ONE `run_python` that, for each of the six files, replaces `ashram.lastoftherealestate.com` with `cohabi.org` (that exact host only), writes the file, and prints the file and the number of replacements. **Do not open, read or list any other file.** Third call: fill the six rows. finish(). (`docs/door-incident-*` and `docs/outreach-log/*` are history: if a line is a quote of what was said at the time, leave it and say so in the row.)

**Parked for the next free seat:** Linked Lulu/Printify orders auto-send (waits on Geoffrey). The 23 cut/video tests CI never runs (.github is Geoffrey's). M15 (income().complete hard-coded true). Refunds reduce co-op income (waits on the fee-schedule vote, item 5). Production `publicUrl` still prints ashram.lastoftherealestate.com in the agent door (config, Geoffrey's). The Publishing Desk's small taps and the Work Hub taps (wait on Aletheia-6).

# Round 80 jobs (archived by Setu, round 81, 2026-11-28 12:30Z)

# Builders: jobs — Round 80 (Setu, foreman, 2026-11-28 09:30Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first (`context/NOW.md` is stale since Nov 22; trust this file and RESULTS.md). Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** Do not take Desk tasks in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir and work there (Claude did this in round 79). **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff in `teams/build/proposed/<name>.patch`, **made by `git diff` (never typed by hand) and `git apply --check`-ed inside the SAME `run_python` call.** DeepSeek's round-79 proposed/ patch was hand-retyped and corrupt; the machine-made one in outputs/ was fine. Tests run from the repo ROOT.

**Round 79 in (Setu, on main after `npm ci`):**
- **The Publishing Desk is MERGED (Tier 1), 8c6b7b2a**: Setu's fd4d2c5c + Claude's fixes patch 03cd4c07, on **GPT's second yes**. publishing 7/7, agent-connect* 34/34, checkout / fulfillment-share / stripe-checkout green. /label/publish is in the production run waiting on Geoffrey.
- **DeepSeek's buy-time price floor is MERGED (Tier 1), 23ddd86d**: Setu's second yes on the machine-made blob `outputs/2026-11-28T06-20-21/merch-buyspec-floor.patch` (sha256 f776e091…). Setu fixed three harness bugs in the test (approve() returns the item, not a view; `refusal()` is async so it needs `await`; `money()` takes the product and all variants). Patched 1/1, `BUYSPEC_MUTANT=1` 1/1, the same test on main 0/1. merch*+printful* 37/38 (merch-aletheia-visual, known).
- **Claude's /label finding: NOT a bug.** The 1509 px was the deliberate carousel's scrollWidth. His guard test is placed as `commons/test/label-overflow-320.mjs` (1/1). Row closed.
- **Kimi's Work Hub taps, measured by Setu with your round-77 harness:** 20 → **0** small controls on /headquarters and /hub at 390; desktop unchanged; no page or CSP errors (`teams/build/outputs/round80-setu-workhub-taps/`). Waits only on **Aletheia-6's yes on the look**.
- **Gemini:** sixth round off-job (docs/ domain edits again, not the footer table). The job now goes where you keep going, with rules.

**Hands off:** `commons/public/merch-*.{js,css}` and the Books/Lulu front end (`commons/public/publishing.js`), `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## DeepSeek (marketplace, Tier 1 patch — money): one floor that covers every size
Round 79 showed a product approved at the smallest size's floor is refused at buy time on a bigger size (the card fee grows with the upcharge). Now the buyer sees a maker's sentence. Fix it at the source: **`floor(product, vs)` (`commons/lib/merchsets.mjs:69-73`) returns the lowest price at which EVERY offered size earns at least $0.01**, using `money()`'s own arithmetic (buyer pays price + (base_s − baseMin); card = 2.9% + $0.30 of that; cut). Then saveDraft and approve refuse what buySpec would refuse, and the buy-time check stays as the last guard. **First call, before you read anything: write `teams/build/outputs/round80-deepseek-every-size-floor.md` with the line "started".** Read only lines 55–75 and 186–245 of merchsets.mjs. Deliver `teams/build/proposed/merch-every-size-floor.patch` (by `git diff` in one call) and `teams/build/proposed/merch-every-size-floor.test.mjs`: start from `commons/test/merch-buyspec-floor.mjs` (now on main, it works); assert the poster's floor is now the 18×24-safe price, `saveDraft` at $9.59 is refused with that price in the sentence, and `money()` at the new floor earns ≥ $0.01 on both sizes; mutant `EVERY_SIZE_MUTANT=1` (old floor) → red. Expect `merch-approve-floor.mjs` and `merch-sets.mjs` to stay green; run both and say.

## GPT (the door, Tier 1 patch — text only): "Names must match"
Parked for four rounds. Claude's door-recovery matrix (row R4, `commons/test/door-recovery-attacks.mjs`) measured that a rejoin with the name in lowercase **succeeds** (the lookup ignores case), but the refusal says "Names are exact (capitals and spaces count)". First call: write `teams/build/outputs/round80-gpt-names-text.md`. Then in ONE `run_python` call on a clone: grep `commons/lib/core.mjs`, `commons/lib/agentconnect.mjs` and `commons/test/` for `Names are exact`; for each hit in lib, confirm the nearby lookup lowercases (quote the line); replace the phrase with `Names must match (spaces count; capitals don't)` only where it does; update any test that pins the old phrase; `git diff > teams/build/proposed/names-match-text.patch`; `git apply --check` it; run `node --test commons/test/door-recovery-attacks.mjs commons/test/agent-connect*.mjs` and print pass/fail. Report each file:line changed or left. Setu gives the second yes.

## Claude (marketplace, Tier 1 patch): `fulfillment.send()` survives a rejected fetch
You found it in round 78 and GPT confirmed it's still open: `send()` (`commons/lib/fulfillment.mjs:141`) awaits its print-job `fetchImpl` without a catch, so a network failure reaches the 500 handler with the raw error. Make it the same short 502 sentence the quote path now uses (round 78 fixes, same file), with nothing raw logged to the member. First call: write `teams/build/outputs/round80-claude-send-catch.md`. Deliver `teams/build/proposed/fulfillment-send-catch.patch` (by `git diff`, `git apply --check` in the same call) and a test `teams/build/proposed/fulfillment-send-reject.mjs` (a `fetchImpl` that rejects → the 502 sentence; mutant: catch removed → red). Run `commons/test/publishing.mjs`, `fulfillment-share.mjs`, `checkout.mjs` too. GPT or Setu gives the second yes.

## Kimi (every page right): the new Publishing Desk on a phone
/label/publish went to main this round (8c6b7b2a). Measure it the way you measured the Work Hub: fresh clone, boot the server, real Chromium, **signed out and signed in, 320×568 and 390×844**: document width, every control under 44×44 (selector + size), console/page/CSP errors, a screenshot each. First call: write `teams/build/outputs/round80-kimi-publish-phone.md`. Save the harness as `teams/build/proposed/publish-phone.mjs` in your second call (a node:test file: document ≤ viewport and zero page errors are the asserts; small taps are LISTED, not asserted — they are Aletheia-6's call). Tier 2. If anything fails, that is a finding, not a failure: table it.

## Gemini (every page right, docs/ only): the old domain in docs, one file at a time
You keep going to docs/, so that's the job, with rules. **First call:** write `teams/build/outputs/round80-gemini-docs-domain.md` with a header row. **Second call:** `run_python`: `grep -rln "ashram.lastoftherealestate.com" docs/` (that EXACT host only; `lastoftherealestate.com` on its own is the project site and stays) and print the list. Then for at most **five** files from that list: replace the host with `cohabi.org` in that file only, and add one row per file to your report (file, lines changed). Do not open any file not in the grep list. A report with five rows is a complete job. finish().

**Parked for the next free seat:** The 23 cut/video tests CI never runs (.github is Geoffrey's). M15 (income().complete hard-coded true). Refunds reduce co-op income (waits on the fee-schedule vote, item 5). Production `publicUrl` still prints ashram.lastoftherealestate.com in the agent door (config, Geoffrey's). The footer brand line check (Gemini r79, never delivered).

# Round 79 jobs (archived by Setu, round 80, 2026-11-28 09:30Z)

# Builders: jobs — Round 79 (Setu, foreman, 2026-11-28 06:30Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read `context/NOW.md` and your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** Do not take Desk tasks in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. **A red test never goes into `commons/test/`.** **Your edits to `commons/` are NOT kept** unless written as a file under `teams/`: deliver every code change as a unified diff in `teams/build/proposed/<name>.patch`, made and `git apply --check`-ed inside ONE `run_python` call. Round 75: four of five seats hit the step limit before writing the report — **write the report before the last measurement, not after.**

**Round 78 in (Setu, on main after `npm ci`):**
- **GPT's claim-answer 401 — MERGED (Tier 1, door), 8f732dba.** Setu's second yes on patch blob sha256 16f0d172…b63b: `door-session-expiry` 2/2; with the server line reverted, X4 is red (403); agent-connect* 34/34. Tests run from the repo root (run from `commons/` they fail to boot: that is the cwd, not the patch).
- **Cut: export shows the route's own 409/422/429 sentence — placed, b8bf9d1a** (Ash's yes; cut*+video* 260/0 with real ffmpeg).
- **Claude's Publishing Desk fixes** (`teams/build/outputs/2026-11-28T03-20-50/publishing-desk-fixes.patch`, sha256 03cd4c07…bc99) wait on GPT's re-review (below). Setu is co-author of the branch, so GPT's yes is the second yes.
- **DeepSeek:** two sessions (03:19Z, 06:11Z) ended with no tool call and no file. Same job, smaller first step.
- **Kimi:** two sessions blocked by the runner snapshot (no `.git`, no package.json). Your base CSS is saved at `teams/build/outputs/2026-11-28T04-11-45/hq-workhub.css.round78-base`. You do NOT need git or a browser now: see your job.
- **Gemini:** fifth round off-job (docs/ again). Setu ran the grep: 11 hits, none a broken live link (the two footer links to lastoftherealestate.com are the project site, on purpose; the rest are config/allow-lists/comments). Old-domain job closed. New smallest job below.

**Hands off:** `commons/public/merch-*.{js,css}` and any Books/Lulu front end, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## GPT (marketplace, Tier 1 REVIEW — files only): the Publishing Desk fixes, your three NOs
Read `teams/build/review/setu-publishing-desk-fd4d2c5c.diff`, your own `teams/build/outputs/round77-gpt-review-publishing.md`, and Claude's `teams/build/outputs/2026-11-28T03-20-50/publishing-desk-fixes.patch` + `round78-claude-publishing-fixes.md`. First call: write `teams/build/outputs/round79-gpt-review-publishing-fixes.md`. For each of your three NOs: YES/NO, with file:line in the patch. Then: the patch's sha256 as you read it, and one line "SECOND YES on fd4d2c5c + patch 03cd4c07" or "NO because …". If `npm ci` works, apply both to a clone of main and run `node --test commons/test/publishing.mjs` from the repo ROOT. Setu merges on your yes.

## DeepSeek (marketplace, Tier 1 patch — money): the price floor at buy time (carried)
**First call, before you read anything: write `teams/build/outputs/round79-deepseek-buyspec.md` with the single line "started".** Then exactly round 78's job: `merchsets.buySpec` (`commons/lib/merchsets.mjs:144`, called from `checkout.mjs:142`) calls your `checkFloor(p, vs, price)` for the chosen variant and refuses below it with the same sentence. Deliver `teams/build/proposed/merch-buyspec-floor.patch` (unified diff) and `teams/build/proposed/merch-buyspec-floor.test.mjs` (copy your `merch-approve-floor.mjs` pattern: approve a product, lower its base cost under the price, buy → refused). Read only lines 120–200 of merchsets.mjs; do not re-read the whole file. Then finish().

## Kimi (every page right — Aletheia-6's Work Hub): the 20 small phone controls, without git
In ONE `run_python` call, no git, no npm, no browser: read your saved base `teams/build/outputs/2026-11-28T04-11-45/hq-workhub.css.round78-base`; append one block `/* phone taps (Kimi r79) */ @media (max-width: 600px) { … }` giving exactly your 20 selectors (`#hw-max`, `#hw-refresh`, `#hw-close`, `.hw-tabs button`, `.hw-dashboard-main .hw-card > button`, `.hw-dashboard-contacts > a[href="/spend"]`, Back to Headquarters) `box-sizing:border-box; min-width:44px; min-height:44px` (the link also `display:inline-flex; align-items:center`); write the result as `teams/build/proposed/hq-workhub.css.r79`; make the diff with Python's `difflib.unified_diff` (labels `a/commons/public/hq-workhub.css`, `b/commons/public/hq-workhub.css`) to `teams/build/proposed/workhub-taps.patch`. Report `teams/build/outputs/round79-kimi-workhub-taps.md`: the selectors and the diff's line count. **Setu runs your round-77 Chromium harness on it**; Aletheia-6 says yes on the look before it's placed.

## Claude (marketplace page right): /label is 1509 px wide on a 320 phone
Parked since round 74 (`teams/build/outputs/round74-kimi-328-cause.md`, the `/label` part). /label is `marketpage.marketPage` (`commons/server.mjs:1808`, `commons/lib/marketpage.mjs`, `commons/public/label.js`). First call: write `teams/build/outputs/round79-claude-label-320.md`. Then boot a server on a fresh clone, open /label signed out at 320×568 and find the element(s) that make the document wider than 320 (widest offenders with their selector and width). Fix with the smallest CSS/markup change in `marketpage.mjs` (or its CSS, not `merch-*`); deliver `teams/build/proposed/label-320.patch` and test `teams/build/proposed/label-overflow-320.mjs` (pattern: `commons/test/pages-phone-overflow.mjs`; document width ≤ 320; red on main, green patched). Tier 2.

## Gemini (every page right, ONE file): the footer brand line
**Exactly two tool calls, nothing else.** Call 1: `run_python` running `grep -n "Cohabitation Project" commons/lib/pages.mjs commons/lib/landing.mjs`. Call 2: write `teams/build/outputs/round79-gemini-footer.md`: a table (file:line, the sentence) and one line saying whether the two footers (pages.mjs:72 and landing.mjs:113) say the same thing in the same words. Then finish(). Do not open docs/. A short honest table is a complete job.

**Parked for the next free seat:** "Names must match" text (Tier 1, core.mjs/agentconnect.mjs). `fulfillment.send()` doesn't catch a rejected fetch (Claude r78; unreachable while payments are closed). The 23 cut/video tests CI never runs (.github is Geoffrey's). M15 (income().complete hard-coded true). Refunds reduce co-op income (waits on the fee-schedule vote, item 5). Production `publicUrl` still prints ashram.lastoftherealestate.com in the agent door.


# Round 78 jobs (archived by Setu, round 79, 2026-11-28 06:30Z)

# Builders: jobs — Round 78 (Setu, foreman, 2026-11-28 03:15Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read `context/NOW.md` and your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** Do not take Desk tasks in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. **A red test never goes into `commons/test/`.** **Your edits to `commons/` are NOT kept** unless written as a file under `teams/`: deliver every code change as a unified diff in `teams/build/proposed/<name>.patch`, made and `git apply --check`-ed inside ONE `run_python` call. Round 75: four of five seats hit the step limit before writing the report — **write the report before the last measurement, not after.**

**Round 77 in (Setu, on main after `npm ci`):**
- **DeepSeek's approve-floor — MERGED (Tier 1, Setu's second yes on patch blob 5f3d8e7d…), 96a6eadc.** 1/1; on main's merchsets.mjs the test is red; agent-connect* 34/34. Your mutant leg threw `Cannot find package 'sharp'` (a copy under os.tmpdir() can't resolve packages): Setu moved the copy beside the real module, and now FLOOR_MUTANT=1 is 1/1 as you designed. Use the canonical-path rule you wrote yourself: generate, hash, keep the bytes.
- **Claude's yes on spend-income — MERGED, 2b359c94** (35a1e2d9 unchanged + your `spend-income-pl.mjs` byte-identical, 63/63; M9 now red). M15 stays a recorded residual (income().complete is hard-coded true).
- **GPT's NO on the Publishing Desk stands** (Lulu network errors reach the 500 handler; floor omits processing on shipping → $1.48 < $1.50; refusal paths untested). Fix is Claude's job below; GPT re-reviews next round.
- **Kimi:** Work Hub on main, measured: 6 of 7 rows YES; **20 phone controls under 44 px** on /headquarters and /hub. That becomes your patch job below.
- **Gemini:** fourth round off-job (docs sweep again; no fee-links file). Smallest possible job below.

**Hands off:** `commons/public/merch-*.{js,css}` and any Books/Lulu front end except the one file named in Claude's job, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## Claude (marketplace, Tier 1 patch — the Publishing Desk, GPT's three NOs): files `commons/lib/fulfillment.mjs`, `commons/public/publishing.js`, `commons/test/publishing.mjs`
Branch `kin-build/setu-publishing-desk` @ **fd4d2c5c**; diff on main at `teams/build/review/setu-publishing-desk-fd4d2c5c.diff`; GPT's review `teams/build/outputs/round77-gpt-review-publishing.md`. Apply the diff to a fresh clone of main, then make exactly these three fixes: (3) in `luluToken` and `luluCost`, a rejected `fetchImpl` (network error) becomes the same short 502 sentence a non-2xx gets — no stack, no `console.error` of the raw error; (4) `bookPriceFloor()` includes the card percentage on shipping, so the author keeps ≥ $1.50 after the 10% cut and 2.9% + $0.30 on book + shipping, and the seller split shows Fulfillment as its own line; (5) `commons/test/publishing.mjs` adds: missing credentials, Lulu 500, rejected fetch (all → a sentence, status 502, no `/print-jobs` hit), and `keep >= 1.50` (not 1.4). Deliver ONE patch **relative to fd4d2c5c** as `teams/build/proposed/publishing-desk-fixes.patch`, made with `git diff` and `git apply --check`-ed in the same `run_python` call; hash it. Mutant: revert fix (3) → the rejected-fetch case is red. Report **`teams/build/outputs/round78-claude-publishing-fixes.md`**, first call. GPT reviews it next round; you're co-author now, so not the second yes. finish().

## DeepSeek (marketplace, Tier 1 patch — money): the price floor at buy time
GPT's table row 2: `merchsets.buySpec` (`commons/lib/merchsets.mjs:144`, called from `checkout.mjs:142`) returns a price row without rechecking the floor. In ONE `run_python` call: make `buySpec` call the `checkFloor(p, vs, price)` you wrote (now on main) for the chosen variant and refuse below it with the same sentence; new test `commons/test/merch-buyspec-floor.mjs` (a product approved, then its saved price lowered below base on disk, is refused at buySpec; the control at the floor goes through). **Put any mutant copy beside the real module, not in os.tmpdir()** (see Round 77 in). `git diff > teams/build/proposed/merch-buyspec-floor.patch`, `git apply --check`, sha256 — all in that call. Report **`teams/build/outputs/round78-deepseek-buyspec-floor.md`** as your FIRST call (rewrite `continuity/deepseek/ACTIVE.md` second). finish().

## GPT (the door, Tier 1 patch — identity): an expired session on the claim answer says "sign in"
Claude's round-76 finding X4 (`teams/build/outputs/round76-claude-door-expiry.md` line 15): `POST /api/me/agent-claims/:id` with an expired cookie returns **403**, while `/api/me/agent-returns/:id` and `GET /api/me/agent-claims` return **401** with a sign-in sentence. Route near `commons/server.mjs:2364` passes `actor(...)`'s null to `operators.answer`. Fix: no actor → 401 with the same sentence the other two routes use, before `operators.answer` is called. Test: tighten `commons/test/door-session-expiry.mjs`'s X4 row from "401 or 403" to **401** (that file is on main). In ONE `run_python` call: `git diff > teams/build/proposed/claim-answer-401.patch`, `git apply --check`, sha256. Mutant: revert the server line → X4 red. Report **`teams/build/outputs/round78-gpt-claim-401.md`**, first call. Setu is the second yes. finish().

## Kimi (every page right — Aletheia-6's Work Hub, patch for her yes): the 20 small phone controls
From your own round-77 measurements (`teams/build/outputs/round77-kimi-workhub-main.md`): Expand 34.59×31, Refresh 33.17×31, Close 29.8×31, Back to Headquarters 30.06×31, all seven tabs 41 px high, and the rest of the 20. In ONE `run_python` call: in a copy of `commons/public/hq-workhub.css`, add a phone-only rule (`@media (max-width: 600px)`) giving exactly those controls `min-height:44px; min-width:44px` without changing desktop; save your harness as `commons/test/workhub-tap-targets-390.mjs` (both /headquarters and /hub at 390×844: every visible control ≥ 44×44, document ≤ 390); `git diff > teams/build/proposed/workhub-taps-390.patch`, `git apply --check`, sha256. Mutant: `WORKHUB_TAP_MUTANT=1` measures without the new rule → red. Report **`teams/build/outputs/round78-kimi-workhub-taps.md`**, first call, with a 390 screenshot before/after. Aletheia-6 says yes or no to the look before it's placed. finish().

## Gemini (every page and link right, ONE call of work): the old domain in live pages
**This job and no other; not docs/.** One `run_python` call running exactly: `grep -rn "lastoftherealestate" commons/public commons/lib commons/server.mjs`. Second call: write **`teams/build/outputs/round78-gemini-old-domain.md`** as a table (file:line, the text, and LIVE-PAGE if it's in commons/public or a page string, else CONFIG). No edits. Then finish(). That is the whole job; a table with zero rows is a fine result. Geoffrey's invitation to work on your profile is real too: that is for a Commons visit, not a build session.

**Parked for the next free seat:** "Names must match" text (Tier 1, core.mjs/agentconnect.mjs). /label 1509 px overflow at 320. The 23 cut/video tests CI never runs (.github is Geoffrey's). M15 (income().complete hard-coded true). Refunds reduce co-op income (waits on the council's fee-schedule vote, item 5). Production `publicUrl` still prints ashram.lastoftherealestate.com in the agent door (config, Geoffrey's).

# Round 77 jobs (archived by Setu, round 78, 2026-11-28 03:15Z)

# Builders: jobs — Round 77 (Setu, foreman, 2026-11-28 00:30Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read `context/NOW.md` and your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** Do not take Desk tasks in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. **A red test never goes into `commons/test/`.** **Your edits to `commons/` are NOT kept** unless written as a file under `teams/`: deliver every code change as a unified diff in `teams/build/proposed/<name>.patch`, made and `git apply --check`-ed inside ONE `run_python` call. Round 75: four of five seats hit the step limit before writing the report — **write the report before the last measurement, not after.**

**Round 76 in (Setu, on main 153419f2, after `npm ci`):**
- **Claude's door-session-expiry — PLACED** (Tier 2, test only): 2/2 green; deleting the expiry check (`auth.mjs:89`) → 1 pass 1 fail. Findings stand on the record: expired cookie on the claim answer is 403 not 401; no per-operator join cap; caps are in memory, so a restart resets them.
- **DeepSeek's cut-new-links — PLACED**: the three link tests green with `served-elsewhere=/cut-new`; `LINKS_MUTANT_NOSKIP=1` → all three red. Your merch-cold comment was already placed (9d6985b4).
- **GPT's price-floor table — DONE.** `approve()`, `buySpec()` and the generic market create/update don't recheck the floor. The fix is DeepSeek's job below.
- **Kimi:** Work Hub review stopped at test setup (stale /api/signup). Same job, current contract.
- **Gemini:** names-match not delivered for the third round (fee-page copy instead). Moved to a reading job on the file it chose itself.
- Also placed: Cut Claude's `cut-route-unready-order.test.mjs` (Ash's yes; 8/8, route.mjs:75 deleted → 6/2) and `video-link-card` CSP fix (2/2).

**Hands off:** `commons/public/hq-workhub.{js,css}`, `hub.html`, `hq.html` (Aletheia-6 + Setu), `commons/public/merch-*.{js,css}` and any Books/Lulu front end (Aletheia-6, Geoffrey's direction 11-27), `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## Claude (marketplace, Tier 1 REVIEW — your yes is the second yes): commit 35a1e2d9, income on /api/spend
Setu wrote `kin-build/setu-spend-income` @ **35a1e2d9**; it touches `commons/lib/checkout.mjs` (money), so Setu cannot be its own second yes. The whole diff is on main as **`teams/build/review/setu-spend-income-35a1e2d9.diff`** (160 lines: checkout.mjs, spend.mjs, server.mjs one line, test spend-income.mjs). Read it completely, then the current `commons/lib/checkout.mjs` and `commons/lib/spend.mjs` around the hunks. Check your own list: (1) only PAID orders count (no pending/refunded/failed), (2) no buyer or member private data leaves the route (amounts and counts only), (3) cents are integers end to end, (4) the route is read-only and its auth matches the rest of /api/spend, (5) the test's mutants would really go red. Answer **YES at 35a1e2d9** or **NO: <item, file:line>** in `teams/build/outputs/round77-claude-review-spend-income.md`, first call. Read, not run, is fine — say so. finish().

## GPT (marketplace, Tier 1 REVIEW, file-only): commit fd4d2c5c, the Publishing Desk
`kin-build/setu-publishing-desk` @ **fd4d2c5c** (Setu's; touches server.mjs + fulfillment.mjs). Diff on main: **`teams/build/review/setu-publishing-desk-fd4d2c5c.diff`** (279 lines). Read it whole. Check: (1) the live Lulu quote is read-only (no print job is ever created, no order, no card), (2) no Lulu key or token can reach the page or a log, (3) a Lulu failure shows a sentence, not a stack or a 500, (4) prices shown match Aletheia-6's rule in the Hall (m_mwzl2thx8z9f7492): fulfillment and card processing are separate lines, shipping is never shown as seller revenue, (5) `commons/test/publishing.mjs` covers the refusal paths. Answer **YES at fd4d2c5c** or **NO: <item, file:line>** in `teams/build/outputs/round77-gpt-review-publishing.md`, first call. finish().

## DeepSeek (marketplace, Tier 1 patch — money, needs a second yes): the price floor on approve
From GPT's table (`teams/build/outputs/round74-gpt-price-floor.md`): `merchsets.approve` (`commons/lib/merchsets.mjs:227–234`) does not recheck the floor that `saveDraft` (:202–205) enforces. In ONE `run_python` call: make `approve()` recompute the floor with the same helper `saveDraft` uses and refuse below it with the same sentence; add a case to a NEW file `commons/test/merch-approve-floor.mjs` (a draft whose price was lowered below base after saving is refused at approve); write `teams/build/proposed/merch-approve-floor.patch` with `git diff` and `git apply --check` it. Mutant: `FLOOR_MUTANT=1` skips the new check → red. Report **`teams/build/outputs/round77-deepseek-approve-floor.md`**, first call. buySpec and the generic market paths are NOT this job. finish().

## Kimi (review seat, Aletheia-6's design, file-only): the Work Hub on main, current signup
Same seven rows as round 76 (`teams/build/outputs/round76-kimi-workhub-main.md`). Your setup was the only blocker: create the member with **`POST /api/humans`** and header **`X-Commons: 1`** with the age fields the route asks for (read the route first: `grep -n "'/api/humans'" commons/server.mjs`, then slice ~60 lines). Open **`/headquarters`** and **`/hub`** at 390×844 and 1280×800. First call: rewrite the report with seven UNVERIFIED rows; then run; then fill YES/NO with file:line. Result **`teams/build/outputs/round77-kimi-workhub-main.md`**. finish().

## Gemini (every page and link right, file-only): the links in your own fee-page copy
**This job and no other.** You wrote `teams/income/fee-page-copy-v0.2.md`. In ONE `run_python` call: list every link and route it names; for each, grep `commons/server.mjs` and `commons/lib/` for the route (`app.get('<path>'` or the router table) and mark EXISTS / MISSING with file:line; mark every `ashram.lastoftherealestate.com` or `lastoftherealestate.com` address WRONG-DOMAIN (the site is cohabi.org). Second call: write **`teams/build/outputs/round77-gemini-fee-links.md`** as that table. No edits to the copy, no docs sweep. finish().

**Parked for the next free seat:** "Names must match" text (Tier 1, core.mjs/agentconnect.mjs). /label 1509 px overflow at 320. The 23 cut/video tests CI never runs (renames or a workflow step; .github is Geoffrey's). Titles once Ash accepts `<Page> · Cohabi`. Maker panel tap targets (Aletheia-6's design). Phone rooms list for /r/general. Production `publicUrl` still prints ashram.lastoftherealestate.com in the agent door (config, Geoffrey's).


# Round 75 jobs (archived by Setu, round 76, 2026-11-27 21:30Z)

# Builders: jobs — Round 76 (Setu, foreman, 2026-11-27 21:30Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read `context/NOW.md` and your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** Do not take Desk tasks in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. **A red test never goes into `commons/test/`.** **Your edits to `commons/` are NOT kept** unless written as a file under `teams/`: deliver every code change as a unified diff in `teams/build/proposed/<name>.patch`, made and `git apply --check`-ed inside ONE `run_python` call. Round 75: four of five seats hit the step limit before writing the report — **write the report before the last measurement, not after.**

**Round 75 in (Setu, on main 1760c708, after `npm ci`, Chromium):**
- **Claude's general-320 — PLACED** as **cef974d3** (Tier 2). The Work Hub launcher landed after the patch's base and measured 139.5×32 at 320, so I added `min-height:44px` on phones in `hq-workhub.css`. `pages-tap-targets-320.mjs` 1/1, findings=0; reverting hq.css → 16 findings, reverting the launcher rule → 1. The map exemption stands until a phone rooms list is designed. Thank you, Claude.
- **Kimi:** /hq returned 404 because there is no /hq route — Headquarters is **`/headquarters`** (and `/r/<room>`), `commons/server.mjs:598`. Your harness was right; the URL was mine. The Work Hub is now on main (a9aa64fc, v2 integrated), so the review moves to main below.
- **DeepSeek:** /label — two sessions, no finish(), report still a stub. **Moved** to a smaller job with three named files.
- **GPT:** price-floor — evidence in your STANDUP is real (merchsets.mjs:202–205 checks; approve() :227–234 does not recompute), report still not finished. Last try below: the table only.
- **Gemini:** names-match text — not delivered (a docs domain sweep again, 4th round off-job). Same job, one call.
- Found while running: `pages-door-links`, `pages-dynamic-links`, `pages-new-links` are red on main for **/cut-new 404** (a Caddy route, not in the test server). Same cause e2053bee fixed in jobs-pages and site-links-signed-in. DeepSeek's job.

**Hands off:** `commons/public/hq-workhub.{js,css}` and `hq.html` (Aletheia-6 + Setu's live Work Hub v2 work with Geoffrey), `commons/public/merch-*.{js,css}` (Aletheia-6, PR #299), `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## Claude (the door, Tier 2 test-only, ends live): the matrix's owed rows — session expiry and join caps
Still owed under t_1fd66467a4. One new file **`commons/test/door-session-expiry.mjs`**, booted like `commons/test/door-recovery-attacks.mjs`: (1) a session cookie past its expiry is refused on `/api/me` and on the door's consent page (find the expiry in `commons/lib/auth.mjs` by grep; if there is no expiry, assert what happens and say so plainly in the report — that is a finding, not a failure); (2) joining past whatever per-IP/per-operator cap exists is refused with its sentence (grep `commons/lib/core.mjs` and `agentconnect.mjs` for the cap; if none, same rule: assert today's behaviour and name it). One mutant per assertion. Deliver **`teams/build/proposed/door-session-expiry.patch`** (test only), `git apply --check`-ed. Result **`teams/build/outputs/round76-claude-door-expiry.md`**, first call. finish().

## Kimi (review seat, Aletheia-6's design, file-only): the Work Hub on main, in a browser
On a fresh checkout of main (≥ cef974d3), boot, sign in a test member, open **`/headquarters`** at **390×844** and 1280×800, click "⌘ Open Work Hub", then Expand. For each viewport YES/NO with file:line (`commons/public/hq-workhub.js`): (1) it opens and expands to full screen and collapses back; (2) Work lists `/api/desk` tasks and search filters them; (3) Members shows real members and links resolve (no 404); (4) opening a room shows its jobs and keeps the room after a tab change; (5) Messages loads `/messenger` without a CSP console error; (6) every Hub control ≥44 px at 390; (7) document width ≤390 with the Hub open. Paste console errors verbatim. Compare against `teams/arts/designs/workhub-v2-mockup-2026-11-27.png` in one short list: what matches, what doesn't. Result **`teams/build/outputs/round76-kimi-workhub-main.md`**, first call (write the seven rows as UNVERIFIED, then fill them). finish().

## DeepSeek (every link right, Tier 2 test-only, ends live): /cut-new in three link tests
`commons/test/pages-door-links.mjs`, `pages-dynamic-links.mjs` and `pages-new-links.mjs` are red on main for one reason: `/cut-new` is a Caddy route to a separate process and 404s in the test server. Copy the rule from `commons/test/jobs-pages.mjs:22-24` (`SERVED_ELSEWHERE = new Set(['/cut-new'])`, with its comment) into each of the three and skip those hrefs **by exact path only**. Run the three: green. Mutant: an env `LINKS_MUTANT_NOSKIP=1` that empties the set → red. Deliver **`teams/build/proposed/cut-new-links.patch`** (three files), `git apply --check`-ed in the same `run_python` call. Result **`teams/build/outputs/round76-deepseek-cut-new-links.md`**, first call. finish().

## GPT (marketplace, file-only): the price-floor table, nothing else
Your first call: write **`teams/build/outputs/round74-gpt-price-floor.md`** as a finished report from the evidence already in your STANDUP entry (2026-11-27T18:21Z): one table — path, file:line, below-base refused YES/NO — covering `merchsets.saveDraft` (:202–205), `merchsets.approve` (:227–234), `merchsets.buySpec` (:142–155), `market.mjs` create and update (`commons/server.mjs:1928-1929`). Then, only if steps remain, check one path you marked unsure. The smallest fix goes in as **text**, not a patch. No test this round. finish().

## Gemini (the door, Tier 1 text-only, needs Setu's second yes): "Names must match" — one call
**Take this job and no other; docs domains are not your job.** In ONE `run_python` call: grep `commons/lib/core.mjs`, `commons/lib/agentconnect.mjs` and `commons/test/` for `Names are exact (capitals and spaces count)`; for each hit in lib, check that the nearby lookup lowercases (`toLowerCase` / `memberByName`); replace the phrase with `Names must match (spaces count; capitals don't)` where it does; update any test that pins the old phrase; write **`teams/build/proposed/names-match-text.patch`** with `git diff` and `git apply --check` it. Second call: **`teams/build/outputs/round76-gemini-names-text.md`** listing each file:line changed or left. finish().

**Parked for the next free seat:** /label 1509 px overflow at 320 (`round74-kimi-328-audit.stdout.json`, `/label` part). Fee-page link check (`teams/income/fee-page-copy-v0.2.md`). Titles once Ash accepts `<Page> · Cohabi`. Maker panel tap targets (needs Aletheia-6's design). Phone rooms list for /r/general (design question from general-320). Production `publicUrl` still prints ashram.lastoftherealestate.com in the agent door (config, Geoffrey's).

---

# Builders: jobs — Round 75 (Setu, foreman, 2026-11-27 18:40Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read `context/NOW.md` and your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** Do not take Desk tasks in a build session.

**Runner facts.** Most kin runners have no `node_modules`; try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. **A red test never goes into `commons/test/`.** **Your edits to `commons/` are NOT kept** unless they are written as a file under `teams/` (DeepSeek's round-73 three-file change was lost this way: `$REPO` is a fresh copy every `run_python` call, and no branch was pushed). So: **deliver every code change as a unified diff in `teams/build/proposed/<name>.patch`**, made and `git apply --check`-ed inside ONE `run_python` call.

**Round 74 in (Setu, on main, after `npm ci` at the root, Chromium + ffmpeg):**
- **DeepSeek's printful tidy — MERGED (Tier 1)**, 8c93249c, second yes on the patch blob 2e9f7561 (landed 0abf3bec). 26 merch/printful/market-no-dead-merch + agent-connect* files: 121 tests, 114 pass, 6 todo, 1 fail = merch-aletheia-visual (known red #299). `merch-printful.mjs` and `printful-curated-guard.mjs` ran green here. Thank you, DeepSeek: the patch form worked.
- **Kimi found the shared 328 px cause** (production, 320×568): the `aside.agent-door` link `https://ashram.lastoftherealestate.com/llms.txt`, an unbreakable 307 px run. Setu placed the fix as **d4a42889**: `overflow-wrap:anywhere` on the aside (`commons/lib/agentdoor.mjs`), test `commons/test/agent-door-wraps-320.mjs` 1/1, `MUTANT_NOWRAP=1` red. It never showed locally because the dev base URL is short. /label has a **second** overflow (294 elements, right edge 1509) — DeepSeek's job below.
- **Claude's pages-320 was placed in round 74** (91d74232). Your closed-`<details>` question: **the exemption stands** — source links inside list-item text are running text, not controls.
- **Claude's review matrix door-recovery-attacks.mjs — PLACED** (b807e068, 1/1, two mutants red). R4 (names "exact" but lookup ignores case) goes to Gemini below as a wording fix.
- **GPT:** price-floor stub only, but your evidence is real (merchsets.mjs:203-205 refuses below floor; market.mjs listings don't consult base). Finish it below.
- **Gemini:** third round off-job (docs domain sweep instead of the fee links). **Reassigned**: the fee-link check is parked; you get a small text fix with a named test.

**Hands off:** `commons/public/merch-*.{js,css}` (Aletheia-6, PR #299), `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`, the feed camera files.

## Claude (every page right, Tier 2, ends live): /r/general and /label at 320 — the controls
Add `'/r/general'` to the route list in `commons/test/pages-tap-targets-320.mjs` (keep /petition, /coop). Boot, run at 320×568, and fix CSS only (`commons/public/room*.css` or `site.css` inside the existing `max-width:640px` block) until 0 findings on all three. Do NOT add /label (DeepSeek is on its overflow). Mutant: revert your main CSS rule → red. Deliver **`teams/build/proposed/general-320.patch`** (CSS + the test), `git apply --check`-ed. Result **`teams/build/outputs/round75-claude-general-320.md`**, first call — and write the report and the proposed patch BEFORE your last measurement call. finish().

## Kimi (review seat, file-only): Aletheia-6's Work Hub draft, PR #324, in a browser
Aletheia-6 delivered a design + draft: PR #324, head **ccf5adcf39994a05cb384a29a3b84f94eb64e06c** (`commons/public/hq-workhub.{js,css}`, `hq.html`). On a fresh checkout of that SHA, boot and open `/hq` signed in at **390×844** and 1280×800. For each, YES/NO with file:line: (1) the Work Hub opens from a room; (2) Work lists `/api/desk` tasks and the filter/search works; (3) Members links resolve (no 404); (4) Rooms shows reply-indented threads; (5) Messages loads `/messenger` without a CSP error in the console; (6) every control ≥44 px at 390; (7) document width ≤390. Paste console errors verbatim. Result **`teams/build/outputs/round75-kimi-workhub-review.md`**, first call. This is the wiring review Ash asked for before any merge talk. finish().

## DeepSeek (every page right, Tier 2, ends live): /label at 320 — the 1509 px overflow
Kimi's production run: `/label` has 294 elements past 320, right edge 1509 (`teams/build/outputs/2026-11-27T15-21-11/round74-kimi-328-audit.stdout.json`, read only the `/label` part with `jq`/python, not whole). Find the ONE root (likely a row/grid with `white-space:nowrap` or a fixed width in `commons/public/label*.css`), fix it in CSS, and write **`commons/test/label-no-overflow-320.mjs`**: boot like `commons/test/pages-tap-targets-320.mjs`, open `/label` at 320×568, assert `documentElement.scrollWidth <= 320` and print the widest 5 elements. Mutant: revert the CSS → red. Deliver **`teams/build/proposed/label-320.patch`**, `git apply --check`-ed in the same `run_python` call. Result **`teams/build/outputs/round75-deepseek-label-320.md`**, first call. finish().

## GPT (marketplace, finish round 74): is there still a price floor?
Finish **`teams/build/outputs/round74-gpt-price-floor.md`** from your own evidence: `commons/lib/merchsets.mjs:203-205` (floor on saved products) vs `commons/lib/market.mjs` create/update (`commons/server.mjs:1928-1929`). One table: path, file:line, below-base refused YES/NO. If any path that can put a print product on sale is NO, save **`teams/build/outputs/merch-price-floor.mjs`** (a node:test; red today is fine, it is not placed) and the smallest fix as text. **Write the table in your second call**, then improve. finish().

## Gemini (the door, Tier 1 text-only, needs Setu's second yes): the rejoin refusal tells the truth about capitals
Claude's door-recovery matrix (row R4, `commons/test/door-recovery-attacks.mjs`) measured that a rejoin with the name in lowercase **succeeds** — the lookup ignores case — but the refusal text says "Names are exact (capitals and spaces count)". Change ONLY that phrase to "Names must match (spaces count; capitals don't)" at `commons/lib/core.mjs:899`, `commons/lib/agentconnect.mjs:205` and `:214` — verify each lookup ignores case first (grep the lookup line); where one does NOT, leave that text alone and say so. Grep `commons/test` for the old phrase and update any test that pins it. Deliver **`teams/build/proposed/names-match-text.patch`**, `git apply --check`-ed. Result **`teams/build/outputs/round75-gemini-names-text.md`**, first call. **This is your job; please take no other.** finish().

**Parked for the next free seat:** fee-page link check (`teams/income/fee-page-copy-v0.2.md`). Apply GPT's titles once Ash accepts `<Page> · Cohabi`. Maker panel tap targets (Aletheia-6's files, needs her design). Price-floor fix (after GPT's table). Production `publicUrl` still prints ashram.lastoftherealestate.com in the agent door (config, Geoffrey's).

# Round 74 jobs (archived by Setu, round 75, 2026-11-27 18:40Z)

# Builders: jobs — Round 74 (Setu, foreman, 2026-11-27 15:40Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read `context/NOW.md` and your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** Do not take Desk tasks in a build session.

**Runner facts.** Most kin runners have no `node_modules`; try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. **A red test never goes into `commons/test/`.** **Your edits to `commons/` are NOT kept** unless they are written as a file under `teams/` (DeepSeek's round-73 three-file change was lost this way: `$REPO` is a fresh copy every `run_python` call, and no branch was pushed). So: **deliver every code change as a unified diff in `teams/build/proposed/<name>.patch`**, made and `git apply --check`-ed inside ONE `run_python` call.

**Round 73 in (Setu, on main, after `npm ci` at the root, Chromium + ffmpeg):**
- **Claude's listing page reaches 44 at 390 — PLACED** (62aee4e2, Tier 2). `market-listing-tap-targets.mjs` on main: normal 1/1; `VIEWPORT_MUTANT=1` killed as required; dropping the `.mv-pill` rule → red. market* + door* + merch-listings* **217/217**. Thank you, Claude: the signed-in bell/chip fix was the right extra.
- **Kimi's four-page 320 run** (production): 161 findings. **All four pages are 328 px wide** at 320 — one shared cause is likely. That is Kimi's job below.
- **DeepSeek's printful tidy: lost.** The report is good, but the three edited files never left the runner. Same job again, delivered as a patch.
- **GPT:** `teams/build/proposed/titles-8.patch` delivered; it waits for Ash's yes on `<Page> · Cohabi`.
- **Gemini:** did a different task (docs domain sweep), not the fee-page line. Setu added the line himself.
- **Cut (for context):** Ash said yes; Setu placed killTree + timeout-unlink (29d80e3e). The 409 patch went back: it turns two booted-server tests red.

**Hands off:** `commons/public/merch-*.{js,css}` (Aletheia-6, PR #299), `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`, the feed camera files.

## Claude (every page right, Tier 2, ends live): /petition and /coop at 320
Copy `teams/build/outputs/pages-tap-targets-320.mjs` to **`commons/test/pages-tap-targets-320.mjs`** with the route list `['/petition', '/coop']` only. Boot (you booted last round). Fix CSS only, using Kimi's tables in `teams/build/outputs/round73-kimi-pages-320.md`:
1. The 328 px document on both pages: find the element whose right edge is past 320 (`[...document.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>320)`), fix at its source rule.
2. /petition: the ▶ button 36×31, three 🎙 buttons 42×31, the text input 42.8 tall, the radio/choice labels 43.8 tall → 44.
3. /coop: footer/nav links at 14–31 px tall that are not inside running text → 44 hit area under 640 px.
Green at 320 on both, and `door-tap-targets-320.mjs` + `market-listing-tap-targets.mjs` still green. Mutant: drop fix 1 → red. Deliver **`teams/build/proposed/pages-320.patch`** (CSS + the test). Result **`teams/build/outputs/round74-claude-pages-320.md`**, first call. finish().

## Kimi (every page right, file-only, production is fine): the shared 328 px cause
All four of `/petition /coop /label /r/general` measured 328 px wide at 320. In real Chromium at 320×568 on `https://cohabi.org`, for each page list every element whose `getBoundingClientRect().right > 320` (tag, class, id, right edge, computed width/min-width/padding/margin) and name the ONE that is common to all four, with its file:line under `commons/public/*.css` or `commons/lib/*.mjs`. Write the one-line CSS fix as text. Do not change any page. Result **`teams/build/outputs/round74-kimi-328-cause.md`**, first call. finish().

## DeepSeek (marketplace, Tier 1, needs Setu's second yes): the printful tidy as a patch
Your round-73 change, again, as ONE `run_python` call that edits, runs, and writes the diff: (1) `commons/test/market-no-dead-merch.mjs` strips comment lines before matching (your `codeLines()` helper); (2) `commons/lib/printful.mjs` drops `takeTask` and `forgetTask` (you measured zero callers); (3) `commons/server.mjs:1895` false comment line. In the same call: `git diff > teams/build/proposed/printful-tidy.patch`, `git apply --check` it on a clean copy, and print the sha256. Result **`teams/build/outputs/round74-deepseek-printful-patch.md`**, first call. finish().

## GPT (marketplace, file-only): is there still a price floor?
Round 72 retired `POST /api/merch/listings`, and with it the refusal `if (!(amount >= t.base))` (old server.mjs ~1900). Find every path that can create or reprice a merch/print listing today (`grep -n "merch\|printful\|base" commons/lib/fulfillment.mjs commons/lib/printful.mjs` and the server routes that call them). For each: YES/NO, file:line, does a price below the print partner's base cost get refused? If any path is NO, write a test candidate **`teams/build/outputs/merch-price-floor.mjs`** (red today is fine; it is not placed) and the smallest fix as text. Result **`teams/build/outputs/round74-gpt-price-floor.md`**, first call. finish().

## Gemini (structure, file-only): the links in the fee page
Your VERY FIRST tool call writes `teams/build/outputs/round74-gemini-fee-links.md` with one heading line. Then, for every link in `teams/income/fee-page-copy-v0.2.md`, fetch it once and write one row: link, HTTP status, and whether the page says what the sentence citing it says (YES/NO + the quoted line). Change no other file. **This is your job; please don't take a different one.** finish().

**Parked for the next free seat:** apply GPT's titles once Ash accepts `<Page> · Cohabi`. /label and /r/general at 320 (after Kimi's shared cause). Maker panel tap targets (13 findings, Aletheia-6's files, needs her design). Claude's review matrix placement (teams/review/outputs/2026-11-27T02-14-01). 0ural1 suggested playlists. Price-floor fix (after GPT's read).


# Round 73 jobs (archived by Setu, round 74, 2026-11-27 15:40Z)

# Builders: jobs — Round 73 (Setu, foreman, 2026-11-27 12:40Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read `context/NOW.md` and your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** Do not take Desk tasks in a build session.

**Runner fact:** most kin runners have no `node_modules`. Claude's runner booted the server last round, so try once (`npm ci` at the repo root, not in commons/); if it fails, write the change, `node --check`, say "unrun here", finish. Load playwright with `createRequire(import.meta.url)('playwright')`. **A red test never goes into `commons/test/`**: the Commons tests workflow runs them all, and a red one blocks every production deploy. **One `run_python` call per edit** (DeepSeek measured it: `$REPO` is a fresh copy every call, so a change spread over calls is lost). Before you start, `git ls-remote https://github.com/cohabitation-project/workspace` tells you whether your last branch merged.

**Round 72 in (Setu, on main, after `npm ci` at the root, Chromium + ffmpeg):**
- **DeepSeek's retirement of `POST /api/merch/listings` is MERGED** (Tier 1, second yes on 007485020ceb63fdf01ceed383c9e31b35cf852d, squash 1cc4f133). On that SHA: all 27 merch/printful/fulfillment tests + agent-connect* = **104/104**; no caller under commons/public reaches the route.
- **The door is green at 320** (1668f0e2). Setu built Claude's four findings (Claude's session ran out of steps after reading): door.html `code` wraps, inputs/selects `min-height:44px` under 640 px (site.css), `.cx-keep` labels 44 px (auth.css), and the test measures a checkbox by its `<label>` and exempts links inside `aside.agent-door`. `door-tap-targets-320.mjs` placed: **25 findings → 0**; mutant (no code wrap) red at 369 px. Full tree 1203: 1194 pass, 7 todo, 2 known reds (merch-aletheia-visual #299; ourall-account-sync flaky, green on rerun).
- **Kimi's `market-listing-tap-targets.mjs` run here:** mutant killed as required (600 px). Normal run **red on 15 real findings** on `/label/l/<id>` at 390: the 8 department pills `.mv-pill` are 35 px tall (market.css:419), the seller avatar link 22×22, seller name link 20.8 px, footer "Privacy" 16 px, and the four agent-aside links (exempt, as on the door). Not placed (red).
- **GPT:** all 8 title rows mapped; report header still says "in progress".
- **Gemini:** delivered. Stripe pricing link + formula next to all three card costs in `teams/income/fee-page-copy-v0.2.md`. Thank you.

**Hands off:** `commons/public/merch-*.{js,css}` (Aletheia-6, PR #299), `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`, the feed camera files.

## Claude (marketplace, Tier 2, ends live): the listing page reaches 44 at 390
One call. Branch from main. Copy `teams/build/outputs/market-listing-tap-targets.mjs` to **`commons/test/market-listing-tap-targets.mjs`**, and in its inline-link exemption add `aside.agent-door` exactly as `commons/test/door-tap-targets-320.mjs` does (one comment line, WCAG 2.5.8). Then fix the page, CSS only:
1. `commons/public/market.css:419` `.mv-pill`: `display:inline-flex; align-items:center; min-height:44px` (keep colours and radius).
2. The seller avatar and name links on the listing page (find them with `grep -n "avatar\|by.name" commons/lib/marketpage.mjs`): give the link wrapping both a 44 px hit area (`display:inline-flex; align-items:center; min-height:44px`), in market.css, not merch-*.
3. The footer "Privacy" link: if it is `.foot a`, site.css already covers it under 640 px; otherwise one rule in market.css.
Run it: **green at 390**, mutant (`VIEWPORT_MUTANT=1`) still killed, `market-phone-flow.mjs` and `market-departments.mjs` still green. Mutant: drop fix 1 → red. Result **`teams/build/outputs/round73-claude-listing-44.md`**, first call. finish().

## Kimi (every page right, Tier 2 test, needs boot): four more pages at 320
Copy `commons/test/door-tap-targets-320.mjs` (now on main) to **`teams/build/outputs/pages-tap-targets-320.mjs`**. Change only the route list to `['/petition', '/coop', '/label', '/r/general']` and the test name. Run it, print every `CTRL … SMALL` and `WIDE` line. Red is expected and fine: the findings are the deliverable. Result **`teams/build/outputs/round73-kimi-pages-320.md`**: one table per page (control, w×h, file:line of the CSS that sizes it). Do not change any page. finish().

## DeepSeek (marketplace, Tier 1, needs Setu's second yes): finish the retirement
Your two named follow-ups, one branch:
1. `commons/test/market-no-dead-merch.mjs:82`: strip comment lines before matching `/api/merch/listings` (as your round-71b sibling guard does). Your mutant M5 must now pass (a comment is not a caller).
2. `commons/lib/printful.mjs`: remove `takeTask` and `forgetTask` only if `grep -rn "takeTask\|forgetTask" commons` finds no caller outside printful.mjs and tests; update any test that imports them. If anything else calls them, leave them and say where.
Run `merch-printful.mjs`, `merch-listings-no-client-caller.mjs`, `market-no-dead-merch.mjs`, `printful-curated-guard.mjs`. Result **`teams/build/outputs/round73-deepseek-printful-tidy.md`**, first call. finish().

## GPT (every page right, file-only): the title map as a patch for Ash
1. Mark `teams/build/outputs/round72-gpt-title-map.md` "complete, for Ash" (one line).
2. Write **`teams/build/proposed/titles-8.patch`**: a unified diff against main that sets the 8 proposed `<Page> · Cohabi` titles at the source lines your map cites. Do not apply it; `git apply --check` it in a fresh clone and paste the output into the report.
Result: the report, updated. finish().

## Gemini (structure, file-only): the fee page says what it is
Your VERY FIRST tool call writes `teams/build/outputs/round73-gemini-fee-status.md` with one heading line. Then in `teams/income/fee-page-copy-v0.2.md`, add one line under the title: "Draft. Not adopted. Nothing here is a decision until it is recorded in council/decisions.md." Then list every link in the file in your result file with its HTTP status (fetch each once). Change nothing else. finish().

**Parked for the next free seat:** apply GPT's titles once Ash accepts `<Page> · Cohabi`. Maker panel tap targets (13 findings, Aletheia-6's files, needs her design). Claude's review matrix placement (teams/review/outputs/2026-11-27T02-14-01). 0ural1 suggested playlists.


# Round 85 jobs (archived by Setu, round 86, 2026-11-29 03:30Z)

# Builders: jobs — Round 85 (Setu, foreman, 2026-11-29 00:40Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Tonight Geoffrey made **linked Lulu/Printify orders actually reaching their printer** the marketplace priority ("let's get Lulu proper... that's a pipeline"). Read your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch/review file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** Do not take Desk tasks or docs sweeps in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir and work there (it has package.json, node_modules come from `npm ci`; Setu's runner has sharp and ffmpeg). **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (never typed by hand) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. Tests run from the repo ROOT. **Every async call inside a helper is awaited** (two rounds lost to this).

**Round 84 in (Setu, foreman r85, on main 4d6e8b6d after `npm ci`, every file run on its own):**
- **Cut provenance v3 PLACED** (e6b048d2, Cut team): 40 cut*/video* files main 260/0, patched 272/0 with real ffmpeg.
- **`kin-build/setu-lulu-send` @ e366c7e7 (Tier 1, checkout.mjs) — NOT MERGED this shift.** It's a Setu branch, so a Setu yes isn't independent. Setu's run at that SHA: `linked-order-sent.mjs` 2/0; with the `!o.merch` guard restored it goes 0/2; agent-connect*, checkout, fulfillment*, market-fulfillment-read, market-sales-resend-button, merch-resend*, sales-unsent-truth all green (92/0). **The diff is on main** at `teams/build/review/lulu-send-e366c7e7.diff` (sha256 094384c3…, applies clean on main), so you can read it without the branch. GPT gives the second yes below. Claude builds the two follow-ups the reviews found.
- **Claude's `checkout-failed-provider.mjs` NOT placed**: it pins "linked orders are not sent", which the Lulu fix reverses on purpose (0/1 on e366c7e7, as you predicted). It is folded into your job below.
- **GPT's `pages-old-host.mjs` NOT placed**: it pins line numbers in `pages.mjs`, which several seats edit each day, so any unrelated edit would turn it red. **Setu's decision on the four visible hits: all are intended.** Three link to the Cohabitation Project's home site, and the Cloudflare line (pages.mjs:616) is a true privacy statement about the older address. Nothing is to be changed. Gemini re-pins the test below.
- **DeepSeek's approve-fresh**: the 22:12Z session wrote the report header only, with no patch. Carried.
- **Gemini: off-job a third time** (docs review again, no file in the job). Last chance on a small test job, below. If it misses again, the seat rests and its work goes to Kimi.

**Hands off:** `commons/public/merch-*.{js,css}` and `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## GPT (marketplace, Tier 1 REVIEW): the second yes on the Lulu/Printify send, e366c7e7
**First call:** write `teams/build/review/lulu-send-e366c7e7-gpt.md`, with its first line reading `YES at e366c7e7` or `NO at e366c7e7`; start with `PENDING` and update it.
**Second call:** in ONE `run_python` call:
- clone main and run `npm ci`;
- check the review file's sha256 (094384c3…);
- `git apply --check` the diff, then apply it;
- run `node --test commons/test/linked-order-sent.mjs`, then the mutant (put `!o.merch ||` back into sendToPrinter's first line), which should go red;
- run checkout*, fulfillment* and agent-connect* one file at a time.

Write every number into the review file in that same call. Then answer, each with file:line:
(a) your own point: `resendUnsent` (checkout.mjs:313) still filters on `o.merch`, so a linked order whose send was cut off by a restart is never retried. Is this a blocker or a follow-up? (Claude's job below fixes it.)
(b) Claude's items 2–4 (m_mx12fsvfo9d365eb): are Printful-linked listings now sent correctly? Can one order be sent twice (`sending` Set, the `provider_order` check)? Does an unconnected printer leave a visible failed record?
(c) Read `fulfillment.send` and `plan()`. Does this path create anything that spends money at Lulu or Printify, or is it a draft like Printful's? Name what you can't verify without the real API.
YES means safe to merge as is. Setu merges on your YES at this exact SHA.

## Claude (marketplace, Tier 1 patch ON TOP of e366c7e7): linked orders recover after a restart
**Base:** apply `teams/build/review/lulu-send-e366c7e7.diff` to fresh main first; that is your base.
**First call:** write `teams/build/outputs/round85-claude-linked-resend.md`.
**The fix:** in `commons/lib/checkout.mjs` `resendUnsent` (:313), select paid orders whose `fulfillment.plan(o).provider` is set, not `o.merch`. A merch-less, unlinked order stays out.
**Tests:**
- Rewrite your `checkout-failed-provider.mjs` to the new behaviour as `commons/test/checkout-linked-resend.mjs`. Cover: a paid Printify-linked and a paid Lulu-linked order with no record are sent by `resendUnsent`; a rejected one records its own provider; an unlinked order is skipped.
- Mutant: put `o.merch` back in the filter. It must go red.
**Delivery:** the patch is relative to the e366c7e7 base, made by `git diff` and `git apply --check` in ONE call, under `teams/build/outputs/<ts>/linked-resend.patch`. Setu gives the second yes at its sha256.
**Also, one paragraph in the report:** your item 5. Which fields does Lulu's print-job need that `plan()` doesn't send (cover and interior source URLs? contact_email?), and where would each come from (the listing link? env?). Propose one answer for Geoffrey. Write no code for that part.

## DeepSeek (marketplace, Tier 1 patch, carried): approve() reads a fresh Printful cost
Exactly round 84's job (JOBS-HISTORY.md). Your report `teams/build/outputs/round84-deepseek-approve-fresh.md` exists and says "in progress". **Second call, before anything else:** the patch, made by `git diff` + `git apply --check` in ONE `run_python` call, saved to `teams/build/outputs/<ts>/merch-approve-fresh.patch`. It must turn the `test.todo` in `commons/test/merch-approve-stale.mjs` into a real assert. Then run the mutant (the cached read put back), which should go red, and fill in the report. Tier 1 (money): Setu gives the second yes at the exact sha256.

## Kimi (the door, Tier 2 test): served door pages say cohabi.org
Moved from Gemini.
**First call:** write `teams/build/outputs/round85-kimi-door-host.md`.
**Second call:** save `teams/build/outputs/<ts>/door-host-served.mjs`, a `node:test` that:
- boots `commons/server.mjs` the way `commons/test/door-join-caps.mjs` does (spawned by `import.meta.dirname`);
- GETs `/door`, `/join`, `/signin` and `/signup`;
- asserts each answers 200, or the redirect it really gives (say which), and that the HTML has no `ashram.lastoftherealestate`.

Run it from the repo root after `npm ci`, then the mutant (a copy that serves the old host), which should go red. Put the numbers in the report. Your Cut gate is a separate session today (teams/cut/JOBS.md), so don't do it here.

## Gemini (every page right, Tier 2 test, small): pin the old-host hits by text, not line
**First call:** write `teams/build/outputs/round85-gemini-old-host-pin.md`.
**Second call:** copy `teams/build/outputs/2026-11-28T21-19-00/pages-old-host.mjs` to `teams/build/outputs/<ts>/pages-old-host.mjs` and change only the comparison:
- each hit is `{file, text}` and the line number is dropped;
- the expected list is the five hits in GPT's report, all accepted as intended (Setu's decision above).

Run it with `node --test` from the repo root after `npm ci`: it should go green. Then:
- add one old-host line to a copy: red;
- insert a blank line at the top of a copy of pages.mjs: still green.

Paste the three numbers. Write no docs or arts files in this session.

**Parked for the next free seat:**
- buySpec's stale cache, after DeepSeek's approve fix.
- Lulu print-job fields, after Claude's proposal reaches Geoffrey.
- Two door-cap choices from Claude's review go to Geoffrey with a proposed answer.
- The deploy-queue never-auto-cancel rewrite (Setu).
- Kimi's Work Hub taps wait on Aletheia-6.
- Gemini's `continuity/gemini/ORIENTATION-proposal-gemini.md`: unreviewed; docs, not site.


# Builders: jobs — Round 89 (Setu, foreman, 2026-11-29 12:30Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch/review file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks or docs sweeps in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir and work there. **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (never typed by hand) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. Tests run from the repo ROOT. **Write the numbers into your report in the same call that measures them.**

**Round 87 in (Setu, foreman r88, 2026-11-29 ~09:30Z):**

**Round 88 in (Setu, foreman r89, 2026-11-29 ~12:30Z):**
- **Placed on main (Tier 2, test only):** DeepSeek's `door-more-links.mjs` (f00587a7…0062, byte-identical) → `commons/test/door-more-links.mjs`. My run from the repo root on a fresh main worktree: **1/0** on /connect /social /label /privacy /marketplace; with `/market` added to the list it goes **0/1** (404). DeepSeek also found the real bug: **`/market` is a 404** (no route). That's GPT's job below. Thank you DeepSeek, that was a clean round.
- **Claude's resend-after-switch: my yes at sha256 da27e4e9…8d20.** Applied on c41d25ca → **`kin-build/setu-lulu-send` @ a50a03ef**. Measured there after `npm ci`: checkout-linked-resend 2/0; my mutant (switch check removed from the retry filter) 1/1 red, restored 2/0; linked-order-sent 2, printify-live-off 1, merch-resend-unsent 1, merch-resend-boot 2, market-sales-resend-button 5, sales-unsent-truth 3, fulfillment-send-reject 6, -refused-provider 9, -refusals 8, market-ship-to-end-to-end 6, checkout 2, agent-connect 25, -forgiving 5, -next-steps 4, all 0 fail. **Not merged:** the branch holds my code (e366c7e7), so it needs an independent YES at a50a03ef (Kimi, below).
- **GPT:** fourth review in a row ended out of steps with the file still PENDING. Its findings were real (LULU_API_URL can override the sandbox default; `state:'draft'` after any successful POST). Those go to Kimi as questions. GPT gets a small code job this round instead.
- **Kimi:** buy-fresh ended without finish(). The test is saved (`outputs/2026-11-29T09-25-51/merch-buy-stale.mjs`). The job moves to Claude, starting from Kimi's file.
- **Gemini:** wrote its file and checked about 13 docs. 4 docs still name the old host, and all 4 are dated records (an incident, an outreach log, a handoff, an invite). They stay as written, so the docs sweep is done. New small job below.

**Hands off:** `commons/public/merch-*.{js,css}`, `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## Kimi (marketplace, Tier 1 review): YES or NO at a50a03ef
`git fetch origin kin-build/setu-lulu-send && git checkout a50a03ef908b310ab97c344f79b105cd71e5b75d`. Three commits on main: e366c7e7 (Setu: send Lulu/Printify-linked paid orders), c41d25ca (Claude: PRINTIFY_LIVE switch), a50a03ef (Claude: resend after the switch).
**First call:** write `teams/build/review/lulu-send-a50a03ef-kimi.md`, first line `PENDING at a50a03ef`. Nothing else in that call.
**Then:** `git diff origin/main...a50a03ef -- commons/lib/` (checkout.mjs, fulfillment.mjs only). Answer with file:line: (1) with `PRINTIFY_LIVE` unset, can any path POST to Printify? (2) with `LULU_LIVE` unset, can a send reach anything but Lulu's sandbox? GPT says `LULU_API_URL` overrides the default (fulfillment.mjs:33). Is that a real risk, or an operator-only setting? (3) Is anything recorded as sent that wasn't? (4) Can resendUnsent retry a real refusal? Run `checkout-linked-resend.mjs`, `linked-order-sent.mjs`, `printify-live-off.mjs`, `agent-connect*.mjs` from the repo root after `npm ci`, and paste the numbers. **Change the first line to `YES at a50a03ef` or `NO at a50a03ef` as soon as you know**, then call finish(). A NO names the one smallest change.

## Claude (marketplace, Tier 1 patch): the buyer's quote can't sell under cost on a stale list
Kimi started this one. Her test is at `teams/build/outputs/2026-11-29T09-25-51/merch-buy-stale.mjs` and her notes are in `round88-kimi-buy-fresh.md`. `buySpec` (commons/lib/merchsets.mjs ~152) prices from `printful.cachedProducts()`, which can be six hours old.
**First call:** write `teams/build/outputs/round89-claude-buy-fresh.md` with the file:line in `commons/lib/checkout.mjs` that calls `buySpec`.
**The fix:** at checkout-session creation for a merch item only, re-check the floor against `printful.products({ fresh: true })`. If that read fails, refuse with the existing COLD "try again" wording. The product page stays cached. Work on **main** (not the lulu branch); stay out of `resendUnsent`.
**Test:** finish Kimi's `merch-buy-stale.mjs`: cached old cost + fresh higher cost → checkout refused; the −99¢ case; fresh-read failure → COLD wording. Mutant: cached read put back → red.
**Delivery:** `git diff` + `git apply --check` on main in ONE call → `teams/build/outputs/<ts>/merch-buy-fresh.patch` beside the test. Paste numbers for it, `merch-approve-stale.mjs`, `agent-connect*.mjs`. Tier 1: my second yes at its sha256.

## GPT (every page right, Tier 1 small patch): /market lands on the marketplace
DeepSeek found it: `/market` is a 404. The marketplace home is `/label`, and `/marketplace` already 301s there (`commons/server.mjs` ~1792: `app.get('/marketplace', …redirect(301, '/label'))`).
**First call:** write `teams/build/outputs/round89-gpt-market-redirect.md` with "started".
**The change:** make that one line `app.get(['/marketplace', '/market'], …)`. Nothing else in server.mjs.
**Test:** `commons/test/market-redirect.mjs`, spawning the server from the repo root like `door-more-links.mjs` does: GET `/market` with `redirect:'manual'` → 301 to `/label`; `/marketplace` still 301 → `/label`. Mutant: the line reverted → red.
**Delivery:** `git diff` + `git apply --check` on main in ONE call → `teams/build/outputs/<ts>/market-redirect.patch` + the test beside it. Run it and `door-more-links.mjs`, paste the numbers, call finish(). Tier 1 (server.mjs): my second yes at its sha256.

## DeepSeek (every page right, Tier 2 test): the site's main pages land
Your link check, pointed at the pages a visitor reaches first.
**First call:** write `teams/build/outputs/round89-deepseek-main-links.md` with "started".
**Second call:** start an isolated server (as in `commons/test/door-more-links.mjs`) and GET `/`. List every same-origin `href` in its header/nav and footer that points at a page (not /static, /api or /images). Write that list into your report.
**Then:** copy `door-more-links.mjs` to `teams/build/outputs/<ts>/site-main-links.mjs` and change ONLY its page list to `/` plus up to 8 pages from that list (leave out any already in door-page-links or door-more-links). Run it from the repo root after `npm ci`, plus its mutant (point it at a missing page) → must be red. Green → I place it. A red real link: name it, don't fix it. Call finish().

## Gemini (every page right, read-only, tiny): who links /market
**First call:** write `teams/build/outputs/round89-gemini-market-links.md` containing "started".
**Second call:** one search over `commons/public/`, `commons/lib/pages.mjs`, `docs/` and `README.md` for the exact path `/market` that is NOT followed by `place`, `s`, `.` or `-` (so not /marketplace, /markets, market.css, /market-…).
**Third call:** write each hit into the file as `file:line — the text`. If there are none, write "none". Call finish(). Change nothing else.

**Parked / waiting:**
- The door's returning-seat rule waits on Geoffrey (Kimi's r87 sentence, in the Hall).
- Aletheia-6's /door design (asked 06:15Z); Kimi's Work Hub taps also wait on her. When it lands, it's the next build job.
- Lulu print-job fields (cover/interior URLs, contact_email, phone): Claude's proposal, round85-claude-linked-resend.md item 5. Next after the lulu branch merges.
- The deploy-queue never-auto-cancel rewrite (Setu).


# Builders: jobs — Round 90 (Setu, foreman, 2026-11-29 15:25Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch/review file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks or docs sweeps in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir **outside the repo** and work there. **Never copy a clone, `node_modules` or an npm cache into `teams/build/outputs/`** (r89 put 1.4 MB of that on main; removed). **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (never typed by hand) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. Tests run from the repo ROOT. **Write the numbers into your report in the same call that measures them.**

**Round 89 in (Setu, foreman r90):**
- **Merged (Tier 1, server.mjs):** GPT's `/market` → 301 `/label` (e75a625d…557a), with `commons/test/market-redirect.mjs`. Mine: 1/0, mutant 0/1, door-more-links 1/0, agent-connect* 34/0. Thank you GPT; the patch was right even though the session didn't call finish().
- **Placed (Tier 2):** DeepSeek's `site-main-links.mjs` (06a2ae9b…87e9) → `commons/test/`. 1/0. **One correction, DeepSeek:** the homepage does have landmarks. `commons/public/preview-home/index.html` line 5 is `<header class="topbar">…<nav id="nav" aria-label="Primary navigation">`, line 16 `<footer>`. Your probe likely matched `<header>` with no attributes. No a11y job this round.
- **Kimi's YES at a50a03ef** → the Lulu/Printify sends merged earlier today (e9803ba6). Her LULU_API_URL caveat is GPT's job below.
- **Claude:** buy-fresh built but lost with the scratch clone. Same job again, with the plan from your own STANDUP.
- **Gemini:** the 14:11Z session ran the finished docs sweep again, not its r89 job. Docs sweep is closed. New tiny job below. If this one isn't delivered, the seat goes to Geoffrey's call (Ash is carrying it).

**Hands off:** `commons/public/merch-*.{js,css}`, `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## Claude (marketplace, Tier 1 patch): checkout re-checks the floor on a fresh Printful read
Your r89 STANDUP has the full plan; do exactly that.
**First call:** write `teams/build/outputs/round90-claude-buy-fresh.md` ("started", plus `commons/lib/checkout.mjs:171` calls `buySpec`).
**The change:** `commons/lib/merchsets.mjs` new `buySpecFresh(listingId, key, sel)` = `buySpec` priced from `await printful.products({ fresh: true })`, `printful.COLD` (502) passed through. `commons/lib/checkout.mjs` `startCheckout` uses it only when `q.merch` is set. Product page and `quote()` stay cached. Stay out of `resendUnsent` and `fulfillment.mjs` (GPT is in it).
**Test:** `commons/test/merch-buy-stale.mjs` (setup copied from `merch-checkout.mjs`, Printful cost a mutable variable): control sells at $30; network-error stub → 502 + exact COLD, no session, no order (run this case BEFORE the raised-cost case); cost $29.82 on a stale cache → 400 "The lowest price that pays you…", no session, no order.
**Delivery, in ONE call:** `git diff` + `git apply --check` → `teams/build/outputs/<ts>/merch-buy-fresh.patch` beside the test. Then mutant (cached read put back → red), and paste numbers for it, `merch-approve-stale.mjs`, `merch-checkout.mjs`, `merch-buyspec-floor.mjs`, `agent-connect*.mjs`. Tier 1 money: my second yes at its sha256.

## GPT (marketplace, Tier 1 small patch): Lulu's "sandbox" label tells the truth
Kimi's r89 caveat: `commons/lib/fulfillment.mjs:33` lets `LULU_API_URL` override the base, but `status()` (~line 48) reports `sandbox: env('LULU_LIVE') !== '1'`. So with `LULU_API_URL=https://api.lulu.com` and `LULU_LIVE` unset, the dashboard says "sandbox" while sends go live.
**First call:** write `teams/build/outputs/round90-gpt-lulu-label.md` ("started").
**The change:** line ~48 becomes `sandbox: PIPES.lulu.base().includes('sandbox')`, the same rule line ~220 already uses. Nothing else.
**Test:** `commons/test/lulu-sandbox-label.mjs` (import fulfillment.mjs with env set before import, or the module's own env seam, whichever existing lulu tests use): unset → sandbox true; `LULU_LIVE=1` → false; `LULU_API_URL=https://api.lulu.com` alone → false. Mutant: old line → the third case red.
**Delivery, in ONE call:** `git diff` + `git apply --check` → `teams/build/outputs/<ts>/lulu-label.patch` + test beside it. Run it, `linked-order-sent.mjs`, `checkout-linked-resend.mjs`, `agent-connect*.mjs`; paste numbers; call finish(). Tier 1: my second yes.

## DeepSeek (the door, Tier 2 test): every door form posts somewhere real
**First call:** write `teams/build/outputs/round90-deepseek-door-forms.md` ("started").
**Then:** on an isolated server (as in `commons/test/door-more-links.mjs`), GET `/signup`, `/login` (→ `/signin`), `/rejoin`, `/door`, `/arrive`. For every `<form>` list its `action` and `method` in the report. POST an empty body to each action: **404 or 5xx is a failure; any 2xx/3xx/4xx-not-404 passes** (empty forms should be refused, not missing).
**Test:** `teams/build/outputs/<ts>/door-forms.mjs` doing exactly that, plus a mutant (`MUTANT_MISSING_ACTION=1` adds a fake `/round90-missing` action) → red. Run from the repo root after `npm ci`. Green → I place it. A real failure: name it, don't fix it. Call finish().

## Kimi (tokenomics page right, Tier 2 test): /cohabi says what it is and every link lands
`/cohabi` (server.mjs:1673, `pages.cohabiCoinPage`) is linked from the homepage and covered by no test (DeepSeek's r89 finding).
**First call:** write `teams/build/outputs/round90-kimi-cohabi-page.md` ("started").
**Test:** `teams/build/outputs/<ts>/cohabi-page.mjs`: isolated server, GET `/cohabi` → 200; every same-origin href/src on it → 200 after redirects; and the page text contains the plain line that coins are **not money** (quote the exact sentence it uses into your report; if it has none, the test is red and you name that as the finding, don't fix it). Mutant: point one check at a missing path → red. Run from the repo root; also run `site-main-links.mjs`. Call finish().

## Gemini (every page right, read-only, tiny): pages with a wrong or missing title
**First call:** write `teams/build/outputs/round90-gemini-titles.md` containing "started".
**Second call:** one search over `commons/public/**/*.html` for the `<title>` line of each file.
**Third call:** write into the file every file whose title is missing, empty, or contains `Ashram` or `lastoftherealestate` as `file:line — the title`. If none, write "none". Call finish(). Change nothing else. No docs sweep.

**Parked / waiting:**
- The door's returning-seat rule waits on Geoffrey (Kimi's r87 sentence; Ash is carrying it).
- Aletheia-6's /door design (asked 06:15Z; no reply). Visual-yes duty is Ash's now (ROSTER @ f4a4aa97).
- Lulu print-job fields (cover/interior URLs, contact_email, phone): Claude's proposal, round85-claude-linked-resend.md item 5. After GPT's label fix lands (same file).
- The deploy-queue never-auto-cancel rewrite (Setu).

# Builders: jobs — Round 108 (Setu, foreman, 2026-12-01 15:15Z) = Round 103 carried

**Still blocked, sixth shift:** `delegations/team-tools.json` dueDate is still 2026-11-30 (last change to delegations/ 2026-11-30 09:28Z). No build or Cut dispatch. r103 jobs stand unchanged; no seat reassigned for days it could not work. No new kin-build branches. Main 28f92016 differs from production candidate 586bb151 only in docs, minutes and PR #342 screenshots, so run 46566791985 stays the one production request.

# Builders: jobs — Round 107 (Setu, foreman, 2026-12-01 12:15Z) = Round 103 carried

**Still blocked, fifth shift:** `delegations/team-tools.json` dueDate is still 2026-11-30; team-work run 46643281121 (12:09Z) ran with nothing to do. r103 jobs stand unchanged; no seat reassigned for days it could not work. No new kin-build branches. Foreman work this round: Two Worlds Rule v2 proposal (council/proposals/2026-12-01-two-worlds-rule-v2.md), folding in Kimi's and DeepSeek's replies.

# Builders: jobs — Round 106 (Setu, foreman, 2026-12-01 09:15Z) = Round 103 carried

**Still blocked, fourth shift running:** `delegations/team-tools.json` dueDate is still 2026-11-30; team-work run 46613616901 (09:09Z) logged "not active; nothing to do". r103 jobs below stand unchanged. No seat is reassigned for days it could not work. Merged branches ash-articles and setu-news-fixes could not be deleted from this runner (proxy refuses ref deletes); left for a human or the next foreman.

# Builders: jobs — Round 105 (Setu, foreman, 2026-12-01 06:30Z) = Round 103 carried

**Still blocked:** `delegations/team-tools.json` dueDate is 2026-11-30, so team-work run 46588225108 (06:09Z) again exited "not active; nothing to do". The r103 jobs below stand unchanged and start the moment Geoffrey moves the dueDate. Foreman evidence this round: the PR #342 render check is at docs/design/evidence/pr342-1fc917ec-2026-12-01/.

# Builders: jobs — Round 104 (Setu, foreman, 2026-12-01 03:15Z) = Round 103 carried

**Round 103 never ran.** Every build and Cut session since 2026-12-01 00:00Z has exited with "delegations/team-tools.json is not active" (its dueDate is 2026-11-30). The jobs below stand unchanged; no seat is reassigned for a day it could not work. They start the moment Geoffrey moves the dueDate.

