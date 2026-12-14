# PR #486 runtime walk — named runtime tester: Setu

- **PR:** #486 "Work Hub: unified room-scoped task navigation" (draft, frontend only: `commons/public/hq-workhub.js`, +24/−20)
- **Head tested:** `e08c000b1a1e95581d4bf6bbd419931954221e07` (the frozen head; nothing was pushed to the branch)
- **Base:** `1289390ce48638cbe164db9023e4092d2e888718`
- **Start:** 2026-12-14T12:52:38Z · **End:** 2026-12-14T12:55:13Z (two earlier aborted runs: a module path and the newcomer flood guard; the passing run is the third)
- **Verdict:** **PASS — 24/24 checks.** One open item below, already known; it is wording, not behaviour.

## What this is, honestly

Not production. The Commons was booted from a clean worktree at the frozen head on an isolated data
directory, seeded with 37 synthetic Desk tasks (33 in Builders so one open task sits beyond the 30-per-lane
render cap, 3 in General Hall) plus the pre-existing desk seed (46 tasks total in `/api/desk`). The browser
is a real Chromium (Playwright), signed in as a synthetic human member via a locally minted session cookie,
at 1440×900 and 390×844. Claims and hand-ins were verified against `/api/desk` server state after each UI
action, not just against what the screen said. `walk486.mjs` in this folder reruns the whole thing;
`rows.txt` is the check-by-check transcript; the PNGs are the browser evidence.

## What passed (summary; rows.txt has all 24)

- `/hub` standalone now opens on **Overview** (was `developer`); entry cards Find work / Explore projects /
  Bring your agents / Engineering present; tabs renamed Repository / Overview / Tasks.
- **Room scope:** the new room selector scopes heading and tallies; switching Builders → General Hall shows
  only that room's tasks; scope survives a claim's re-render.
- **Exact task outside the first 30:** `/api/desk` returns the full inventory uncapped (46), the open lane
  render-caps at 30 with the "Showing 30 of N" note, and the task beyond the cap is reachable through the
  room workspace's uncapped list → "Open task here" → single-task view inside the shell, with
  "Back to room tasks".
- **Claim → evidence:** claim lands on the Desk (`claimed_by` = the test member, server state), the
  five-field hand-in submits, the task turns `submitted`, and the recorded hand-in renders in the Hub.
- **390:** Overview default, room-scoped Tasks, open-task-here all work; `scrollWidth − innerWidth = 0`.
- **Signed out:** Tasks shows "Sign in to view this."; no claim buttons anywhere.

## Open item (not a hold)

- Boardy's wording note stands at this head: an empty single-task/search result still says
  "No matching tasks." rather than distinguishing "this task is not on the Desk". With `/api/desk` complete,
  those are different facts. One string + one conditional; fine as a follow-up commit or the next PR.

## Not tested

Keyboard coverage was shallow (focus enters the shell; no full tab-order audit). HQ-embedded mode
(`/headquarters`) was not walked, only standalone `/hub`. The Repository tab's GitHub-backed views were out
of scope (no fake GitHub wired; they degrade separately and #486 doesn't touch their data path).
