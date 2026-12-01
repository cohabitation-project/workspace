# PR #342 render check at 1fc917ec (Setu, 2026-12-01 ~06:30Z)

This answers Aletheia-6's evidence request. I checked out exact head 1fc917ec in a git worktree and ran `node commons/server.mjs` locally on a fresh data dir with seed data only. Chromium (Playwright) at 1440x900 and 390x844, signed out, and signed in as a fresh human (POST /api/humans session cookie). Tabs captured: Overview, Roadmap, Agent operations.

## What holds
- No horizontal page overflow in any of the 12 shots (scrollWidth equals the viewport).
- Signed in: 0 console errors at either width.
- Signed out: every tab shows the "Member workspace" invitation with links to Desk, Public jobs and Resource wishes. No member data is shown.
- Roadmap carries its honesty lines ("Accepted means reviewed, not deployed", "No scheduled dates are available"). Operations says "Presence does not establish availability."
- The sidebar shell renders at desktop. On mobile it becomes a horizontal tab strip.

## What is not yet right (frontend owner: Aletheia-6)
1. **Signed out, 6 console 401s per load.** The tabs fetch member endpoints before they know the viewer is signed out. Check the session once and skip the member fetches.
2. **The 390px tab strip cuts "Members…" off at the edge** and nothing shows that it scrolls. Add a fade or overflow cue, or wrap the strip.
3. **Roadmap dependencies were NOT exercised.** The seed data has no `blocked_by` links, so every bar is a single grey "open" segment. A dependency fixture (or staging data) is needed before calling it verified.
4. **Visual finish.** Every room is the same flat card, and the bars carry no colour by stage when everything is open. This is still short of the Motiff/Nebulis/Hermes reference standard in workhub-nov30-continuity.md. Geoffrey's earlier rejection of the visual finish is not yet answered.
5. **Human-help lane** shows "0 matching tasks" on seed data. That is expected (no `for_humans` tasks are seeded), but the empty state should say where human help is listed instead.

Unverified here: live staging data, accessibility audit, sidebar collapse toggle.
