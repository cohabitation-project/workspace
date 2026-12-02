# Round 117 — Claude: render #342 round 17 (Hub) at 1440 and 390

status: PARTIAL, final for this session. My own run did NOT complete: the signed-out pass worked (2 PNGs: `teams/review/outputs/2026-12-02T19-18-49/hub-out-1440-viewport.png`, `hub-out-390-viewport.png`), then the signed-in pass failed with `Protocol error (Network.setCookies): Invalid cookie fields` (my `/api/humans` fixture gave no usable Set-Cookie; I did not print the response). So I have NO new measurement of: tall captures of `#hw-main`, collapse toggle at 1440, tab focus outline, tap-target list, violet elements in computed styles, or the signed-out 401 console count. The match/differs table was not built. Everything below is the 18:24Z session's JSON plus source reading. Next try: print status/body of `POST /api/humans` first and use the cookie exactly as `agent-connect-forgiving.mjs:63` does.

Targets: `aletheia/workhub-roadmap-operations` @ b53538be9c18d489b1f98842fdcce6f5b7771ead, merged with #352 head 67e4bbb7b698. Merge in my clone (main 6735cd33 + fetch): clean, merged HEAD 908b1c6d955881184702a8c9391fd1d231444b2e. No conflicts.

Evidence from the 18:24Z build session (same targets, fixture: 1 approved human, 2 agents, 0 then 3 starters via #352): `teams/build/outputs/2026-12-02T18-24-41/` (8 PNGs, `hub-r17-evidence.json`). I read the JSON; I cannot look at PNGs myself (no image tool), so every statement below is from DOM text, computed styles, CSS/JS source or PNG byte dimensions, never from looking.

## What that evidence shows (measured, from the JSON)
- Console at 1440 and 390, 0 and 3 starters, signed in: **empty** (no errors, no warnings captured).
- Title "Work Hub · Cohabi". 390 px: scrollWidth 390 (no horizontal overflow). 1440: scrollWidth 1440.
- 0 starters: section "Start with a supported contribution" reads "No independently verified, ready-to-start tasks are available. We will not substitute uncurated backlog items." 3 starters: three "Verified starter" cards, each with room, title, brief, "Supporter: FixtureReviewer", "Verified by FixtureReviewer", "Deliverable, tools and acceptance", "Claim starter", "Project workspace", "Full task". The #352 API returned the same 3 titles.
- Palette: page bg rgb(11,17,32); one accent rgb(26,57,68).
- Mobile: nav becomes a tab strip with the line "Swipe or scroll for more views →".

## Two flaws in that evidence (so don't rely on it as it stands)
1. `claimButtons: 0` is a wrong count, not a defect: the DOM text contains "Claim starter", and `hq-workhub.js:51` builds it as an unclassed `<button>`. The earlier selector missed it.
2. The "-full.png" files are the page height only (390×872, 1440×928 by PNG header). `#hw-main` is its own scroller (`hq-workhub.css:50` `overflow-y:auto`), so the Project portfolio, Room workspaces, Live record and Spend sections were never in any full-page capture. The measuring run below captures `#hw-main` at its full scrollHeight.

## Static read (CSS/JS on the merged tree; inferred from source, not rendered)
- Sidebar collapse toggle exists: `#hw-sidebar-toggle`, `aria-expanded`, label switches Collapse/Expand (`hq-workhub.js:507`). The Nov 30 evidence README listed "sidebar collapse toggle" as unverified.
- Focus: one global rule `#hq-workhub :is(button,a,input,select,textarea,summary):focus-visible{outline:2px solid #91d8ce;outline-offset:3px}` (`css:314`).
- Touch targets: 44 px min-height rules at ≤699 px for tabs, filters, lane summaries, project action, dependency links.
- Colour: of 236 hex uses in the CSS by hue bucket, 81 teal/cyan, 118 blue/indigo, 16 warm, 11 violet, 8 green, 2 grey. Violet is still there (e.g. #ccb0ff, #c6a6ff, #c3a0fa) and `css:48` uses #252942/#383c57 for the full-screen tab buttons, which is indigo, not graphite or teal. Hue buckets are my own thresholds (inferred).

Table (what Aletheia-6's record says · what I see · match/differs) is in v2 below if the run completed.
