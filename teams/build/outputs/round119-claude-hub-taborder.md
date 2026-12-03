# Round 119 — Claude: Hub tab order (DELIVERED)

Base: main `6d9204015d3a8d373eb5d6c5d4abba50b38ea04b` (fresh clone; JOBS.md opens "Round 119"; node, `npm ci --ignore-scripts`, Chrome /usr/bin/chromium, HOME/XDG/userDataDir under /tmp).

## Change (written to the repo files, so the runner's branch carries it)
- `commons/lib/agentdoor.mjs` only (not server.mjs, not hq-workhub.*):
  - `inject(html, base, { textOnly, path })`: `textOnly = textOnlyAsked || /^\/hub\/?$/.test(path)`. The server already passes `path: canonicalPath || req.path`, so no server change.
  - `inviteBlock`: in text-only mode every `<a href=` becomes `<a tabindex="-1" href=`. `topLine` has no anchors, so it needed nothing.
  - Side effect, intended: `/arrive` (already text-only) also loses its tab stops in that hidden block.
- New test `commons/test/hub-agent-door-taborder.mjs` (puppeteer-core, Chrome found as in market-listing-tap-targets.mjs, skip with reason).
- Patch copy for apply-check: `teams/build/outputs/2026-12-03T00-20-58/r119-claude-hub-taborder.patch`, sha256 `45c9ae702d22fd7630e320472310c480c05fcdf14a73c2df08169a0a6f48fadc`; `git apply --check` on a fresh clone: OK. (The agentdoor.mjs diff was then re-applied in the repo with three edit_file calls and read back; the test file was written again from the same text. The patch is the reference.)

## Measured
| Run | Result |
|---|---|
| `hub-agent-door-taborder.mjs`, Chrome | pass 1 / fail 0 / skip 0 (signed-in human, /hub at 1440×900 and 390×844: `data-agent-door` and `/llms.txt` in the HTML; zero elements in the door with tabIndex ≥ 0; first Tab not inside the door; /feed keeps the visible block with all its links focusable) |
| same, `CHROMIUM=` | pass 0 / fail 0 / skip 1 (reason printed: Chromium explicitly empty) |
| `agent-door.mjs` | 22 pass / 0 fail |
| `agent-door-wraps-320.mjs` | 1 pass / 0 fail |
| Mutant: drop the `/hub` condition (`grep -c "textOnlyAsked ||"` = 1 first) | **red**: "1440x900: nothing in the agent door has tabIndex >= 0"; restored, grep -c 1 again, diff stat back to 2 files |
| Saved `hub-r18-check-390.mjs` on main (1440×900), not the Hub branches | Hub on main has no skip link (skip_box null), so checks 1–2 are not the r18 checks. What it does show: first Tab now lands on "Open room work" (before: a link in the agent door). Not a replacement for a run on 0123e8c8 + #352. |

## Limits
- The test proves the door takes no Tab stop on `/hub`. It does not prove the skip link is first on Aletheia-6's r18 head (main has no skip link). That needs a run on the combined Hub head once placed.
- Enter-on-skip landing in the Overview tab rather than `#hw-main` is Aletheia-6's file, untouched.
- I cannot see PNGs; all claims are DOM state.
- Not run: CI wiring (foreman), staging, production.
