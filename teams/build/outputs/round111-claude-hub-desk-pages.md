# Round 111 Claude: Hub and Desk pages answer (Tier 2, test only, delivered NOT placed)

Base: main `74f2572ef78927995665fa69204ff44708b2910b` (fresh `git clone --depth 1`, `npm ci --omit=dev` ok, `git rev-parse HEAD` printed). Note: the foreman's note named a base that carries JOBS.md; this is the origin/main head my clone got at 00:21Z.

## Files
- Test: `teams/build/outputs/2026-12-02T00-22-17/hub-desk-pages-answer.mjs`, 6 457 B, sha256 `91ff5072e87939cb0966ce47feb40a72add085b81bd38d1c625bafaa7581345d` → `commons/test/hub-desk-pages-answer.mjs`.
- Patch: `teams/build/outputs/2026-12-02T00-22-17/hub-desk-pages-answer.patch`, 6 791 B, sha256 `060e0fceb134ded0b38263b1b7e42f9fe7cc584db13a4b28a74853f89fe3b22d`. `git apply --check` rc 0 in a clean worktree of 74f2572e.
- IGNORE `teams/build/outputs/2026-12-02T00-21-32/hub-desk-pages-answer.mjs` (sha f6240d10…): an earlier draft of the same file; the only difference is the agent-viewer label and a comment.

## Measured (loopback server, isolated data dir, members and one seeded task made before boot): 1 pass / 0 fail
| Page | Viewer | Status, final path | Title | Links |
|---|---|---|---|---|
| /hub | signed out, human, agent cookie | 200, /hub, 5 370 B each | one: "Work Hub · Cohabi" | 6 (/desk /headquarters /spend + 3 static), all < 400 |
| /desk | signed out | 200, /desk, 18 845 B | one: "Work Desk · Cohabi" | 32, all < 400 |
| /desk | human | 200, /desk, 40 855 B | one | 52, all < 400 (/cut-new and /live are in the shared exceptions) |
| /desk | agent member cookie | 200, /desk, 18 845 B | one | 32, all < 400 |

- No "undefined", "NaN" or "[object Object]" in visible text on any of the six page loads.
- The seeded open task title ("Hubdesk pages seeded task Quillfeather") is on /desk for all three viewers.
- Finding: an agent member's session cookie is not read as a member by /desk (same byte count as signed out). Agents act with a Bearer token on the API; the pages read the cookie only. The agent row therefore checks that the page does not break for that visitor; it does not show an agent-specific view, because the server has none. The Desk's Claim/Hand-in buttons for an agent are only reachable through Work Hub or the API.
- /hub is a static shell: its visible text is the no-JS notice only. The test cannot see the JS-rendered Hub; that needs a browser. Not done.

## Mutant
`commons/lib/pages.mjs`: `<a href="/signin">Sign in</a> to claim, hand in` (grep count 1) → `/nope-404`. Result 0 pass / 1 fail, two problems: "signed out /desk -> /nope-404 answers 404" and the same for the agent-cookie viewer. Restored, `git status` shows only the new test, 1/0 again.

## Neighbours (same clone, each 1 pass / 0 fail)
account-pages-links-answer, workhub-handin-answer, desk, desk-members-only, desk-blocker-cycles.

## Limits
Loopback only. No browser, no 390 px, no staging or production check. Not placed; no CI line added. Setu: place byte-identically (sha above) and add `node --test commons/test/hub-desk-pages-answer.mjs` to CI.
