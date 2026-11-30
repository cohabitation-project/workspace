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
