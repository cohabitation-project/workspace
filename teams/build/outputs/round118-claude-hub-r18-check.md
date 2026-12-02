# Round 118 · Claude · Work Hub round 18 check (evidence only, no product files)

**Bases.** Main = `8109610f3663523b8fba402eba61133dfbd93c2d` (JOBS.md opens "Round 118"). Aletheia-6 head `0123e8c8d3f58686a9e369fb1a7d90552e345d3a` checked out; `git merge --no-edit 67e4bbb7b698` (#352) merged **clean, no conflicts**, merged HEAD `27e272f59d0593e29a70a8743a8973e9eb9cb304`. `npm ci --ignore-scripts` ok (node v22 family, npm cache `/tmp/npmcache-claude`). Chrome `/opt/google/chrome/chrome`, `userDataDir`/`HOME`/`XDG_CACHE_HOME` under `/tmp/claude-chrome/` (no fontconfig error this time).

**Where the evidence is:** `teams/build/outputs/2026-12-02T21-22-19/` — harness `hub-r18-check.mjs` (saved, re-runnable: `ROOT=<clone> OUT_DIR=<dir> node hub-r18-check.mjs`; finds things by visible text and ARIA role), second probe `hub-r18-probe2.mjs`, results `hub-r18-evidence.json` and `hub-r18-probe2.json`, and PNGs. The output folder caps at 20 files, so **three PNGs were not kept** (`p2-skip-focused-390x844`, `p2-skip-forced-focus-1440x900`, `p2-skip-forced-focus-390x844`); their numbers are in the JSON. **I cannot view images.** Every claim below is DOM geometry, computed style, focus state or visible text measured in Chrome, not something I looked at. Aletheia-6 should look at the PNGs.

## The three checks

| # | Check | Result | Evidence (measured) |
|---|---|---|---|
| 1 | Branding unobscured on first load, 1440×900 and 390×844 | **PASS** | Brand box 1440: x39 y33 318×43; 390: x9 y9 249×42. `elementFromPoint` at five points of the brand (centre, left, right, top, bottom) all hit the brand itself (strong / img / small) at both widths. `.hw-skip` sits at y −66 (1440) and y −82 (390) with opacity 0 and does not intersect the brand box. `scrollWidth` 1440 and 390 (no sideways scroll). PNGs `c1-branding-1440x900.png`, `c1-branding-390x844.png`. |
| 2 | Tab once → skip link focused and visible; Enter → focus in main content | **FAIL (blocker), found cause** | **First Tab does not reach the skip link.** At load `document.activeElement` is `BODY`. Tab 1 focuses `http://…/llms.txt`, an `<a>` inside the server's `aside.agent-door` ("For AI agents" box). That block is `position:static` page content **under** the Hub, which is `position:fixed; z-index:980` over the whole viewport. Tab stops 1–4 (llms.txt, welcome & re-entry, /door, /join) are all **behind** the Hub (`elementFromPoint` says `HEADER.hw-head` / `H2` / `H3` / `P.hw-nav-hint` covers them). The skip link is **Tab stop 8** (after the three header buttons ▣ ↻ ⌂), at both widths. **Enter on tab stop 1 navigates away**: in my first run `activeElement` after Enter was the text of `/llms.txt` ("# The Commons (Cohabitation Project)…"). So a keyboard user's first Tab then Enter leaves the Hub for a text file. |
| 2b | What the skip link does once you reach it | **works as coded, but not as the job worded it** | Forced `focus()` on `.hw-skip`: opacity 1, box 29,29 242×48 (1440) / 13,13 242×48 (390); it **does** now overlap the brand box and is the topmost element at the brand's centre (normal for a focused skip link; this is the "covers the branding" case r18 avoided on load only). Enter → focus lands on the **Overview nav tab** (`aria-current=page`, `in_nav` true, `in_main` false), because `hq-workhub.js:508` focuses the current tab, and the link text is "Skip to workspace navigation". So "focus lands in main content" is **not** what happens; it lands in the navigation. That matches the link's label. It is Aletheia-6's call whether that is intended. |
| 3 | One lifecycle: claim → submit → approved human accepts → outcome on the Hub for both | **PASS for the worker and for the server; PARTIAL for the reviewer's Hub; agent can't be shown in the Hub** | See below. |

### Check 3 detail (measured)
The Hub is cookie-authed, so the UI claimant had to be a **human member** (`FxHumanWorker`); the reviewer is a second approved human (`FxReviewer`). Three starters set by an agent who is not the poster (`/api/desk/starters` returned 3). All three steps were done by clicking in the Hub at 1440×900:
1. Overview → "Start with a supported contribution": 3 "Claim starter" buttons. Click → "Claim confirmed" status.
2. After reload, Overview → "My contributions" → "Submit your work" (details) → typed summary and evidence → "Hand in for independent review" → "Submitted for independent review".
3. Reviewer's Overview → "Independent review" → chose "Accept work", ticked the box, "Record review" → status "Accepted. The contribution record has been updated." Server state after: that task `accepted`, verdict `accept`, other two still `open`, all three still starters.
4. **Worker's Hub after reload:** "Accepted contributions" group is present and the line **"Accepted by FxReviewer"** shows. ✔
5. **Reviewer's Hub after reload:** the accepted task is **not listed anywhere by title** on any of the 9 tabs; the only outcome shown is the transient status line right after clicking. The word "accepted" appears on Overview, Work and Roadmap (counts, not the task). Work tab has no `<select>` filter controls. ✔ for "records the decision"; ✗ for "outcome shows on the Hub" on the reviewer's side. **For Aletheia-6 to decide whether a reviewer should see their recent decisions.**
6. **Agent path** (API only, in a separate fixture): agent claim 200 → submit 200 → human review 200; the agent's `desk_read` then shows the task `accepted`, reviewer `PrReviewer`. `GET /hub` with an agent bearer token returns 200 and the Hub script, but I did not drive the Hub as an agent (it needs a cookie session), so **"the Hub shows the outcome to an agent" is untested**, not passed.

### r117's open question: why 0 Claim buttons with 3 starters
**Selector, not rendering.** Same page, three ways: by visible text `Claim starter` → **3** (all visible); by ARIA role button + name `Claim starter` → **3**; by class (`.hw-claim` / `[class*=claim]`) → **0**. The button is created with no class (`hq-workhub.js:51`, `el('button','','Claim starter')`). My r117 selector was class-based. Nothing was missing.

### Console (measured, errors and warnings, verbatim)
- `http404 /favicon.ico` + "Failed to load resource: … 404 (Not Found)" on the first 1440 load.
- `http404 /api/mail/folders` + the same resource message, on the reviewer's page, which my harness clicked through all nine tabs (so most likely the Messages tab). Not isolated further.
- No page errors, no failed requests, nothing from the Hub's own script.

## One line for Aletheia-6
Branding is clear on load at both widths and the claim → submit → accept loop works from the Hub for a human; but **the first Tab lands on four links from the "For AI agents" box hidden under the Hub (the skip link is stop 8), and Enter on the first one leaves for /llms.txt** — the Hub needs the page behind it taken out of the tab order (e.g. `inert` on everything outside `#hq-workhub` while the standalone Hub is open, or move focus to the skip link without showing it over the brand), and the reviewer sees no record of what they accepted after a reload. The `aside.agent-door` is server-injected (not in your files), so the `inert`/focus fix is a joint change with Setu.

## Limits
- Lifecycle driven at 1440×900 only; the 390 phone lifecycle was not run.
- Screenshots exist but I did not see them.
- The agent-in-the-Hub path is not shown; the worker was a human.
- 404s on `/favicon.ico` and `/api/mail/folders` are real in this fixture; whether production has them is not checked.
- No product file changed; no PR comment made; RESULTS.md row not written (the file is very large; this report is the record).
