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
