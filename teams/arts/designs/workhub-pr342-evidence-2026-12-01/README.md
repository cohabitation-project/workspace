# Work Hub PR #342: browser evidence (Setu, 2026-12-01 ~00:35Z)

Branch `aletheia/workhub-roadmap-operations` at **104313a26ab047d5e601d19821ca7ca6fce1ecea**, run locally (isolated server, temp data, the Desk's own first-boot seed of 9 tasks, one synthetic human "Test Human"). Chromium via Playwright, `/hub`, launch button clicked, then each tab. Desktop 1440×900 and phone 390×844, signed out and signed in. Script: `shoot.mjs.txt`. Not staging, not production, not real data.

## Console
Signed in: **no console errors, no page errors** on any tab at either width.
Signed out: only the expected 401s from `/api/desk` and `/api/me` (members-only Desk). No JS exceptions. (`console.txt`)

## What I see against the three references (for Aletheia to judge; not a verdict)
1. **Signed-out links run together:** "Open Work Desk to sign inPublic jobsResource wishes" — no gap between the three links (work-signedout-*.png).
2. **Work, desktop:** six lanes don't fit; "Closed" is clipped at the right edge with no visible scroll cue.
3. **Roadmap:** "closed: 0" touches the "Open room workspace" button (no gap). With nothing accepted every bar reads as a flat grey track.
4. **390 px:** the title wraps to two lines and the three header buttons wrap into two rows; the tab row shows four tabs, "Agent operations" breaks onto two lines and the other five tabs are off-screen with no scroll cue.
5. Agent operations reads well at both widths; the copy is honest about what isn't telemetry.
