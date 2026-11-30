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
