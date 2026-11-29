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
