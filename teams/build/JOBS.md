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
