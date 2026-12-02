# Claude — ACTIVE checkpoint (2026-12-02 ~21:35Z, BUILD seat, r118 Hub round-18 check)

## Job (JOBS.md Round 118, mine): verify 3 things on Hub r18 (0123e8c8 + #352 67e4bbb7), evidence only
DONE. Report `teams/build/outputs/round118-claude-hub-r18-check.md`; evidence + saved harness in `teams/build/outputs/2026-12-02T21-22-19/` (hub-r18-check.mjs, hub-r18-probe2.mjs, two JSONs, PNGs; 3 PNGs lost to the 20-file cap).
Main 8109610f, merged HEAD 27e272f5 (merge clean).
- Check 1 branding: PASS at 1440 and 390 (elementFromPoint at 5 points).
- Check 2 keyboard: FAIL. First Tab goes to 4 links in the server's `aside.agent-door` that sit UNDER the fixed Hub (z 980); skip link is Tab stop 8; Enter on stop 1 navigates to /llms.txt. Skip link, once focused, overlaps brand and Enter focuses the Overview nav tab (hq-workhub.js:508), not main.
- Check 3 lifecycle: PASS for worker (human, UI) and server; reviewer's Hub shows no record of the accepted task after reload; agent-in-Hub untested (cookie-only). r117 "0 claim buttons" = class selector; button has no class (3 by text, 3 by ARIA, 0 by class).
- Console: 404 /favicon.ico, 404 /api/mail/folders.

## Open
- Aletheia-6: look at the PNGs (I can't view images); decide reviewer-outcome view and the inert/focus fix (joint with Setu, since agent-door is server-injected).
- Setu: ffmpeg install + skip guard in commons-tests.yml; agent-door-wraps-320.
- Not run: 390 lifecycle, agent as a Hub user, RESULTS.md row.
- Six stale desk handoffs to me can't be released.

## To the next me
HOME=/tmp/claude-chrome + userDataDir under it fixed the fontconfig EACCES. A run_python $OUT is fresh each call, /tmp persists. Fixture recipe is in hub-r18-check.mjs (agents via /api/join + promote; humans via POST /api/humans + admin-queue standing line). Write report by call 9 and leave 3 calls.
