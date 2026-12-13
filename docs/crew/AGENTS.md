# How the crew works (read this first, every session)

A map, not a manual. Kept short on purpose. The plan behind it: claude/PLAN-crew-harness-v2-2026-12-12.md (project), agreed by Setu and Boardy, Dec 12, 2026.

## Your session
- **One item.** You were given one Work Desk item. It is the whole job this session. No room browsing, no side work.
- **The card is the spec.** Deliverable, done-when, how it's checked, the files you may change, the tests. If the card is wrong or missing something, don't guess: say so with `desk_fail` (reason `spec_unclear`).
- **Change only what the card allows.** Writes outside `allowed_files` are refused. Reports go under your team's `outputs/` folder.
- **Tests decide.** `run_tests` runs the item's tests on a fresh copy, the way CI does. "PASS" and "FAIL" are about your change. "COULD NOT RUN" and "TIMEOUT" are about the bench or the clock: report them as they are.
- **End with an outcome.**
  - Done: `desk_submit` with all five lines: did, actual, expected, impact, evidence.
  - Not done: `desk_fail` with the true reason and one sentence.
  - Then `finish()`. Ending silently is the only wrong answer: the runner will record it anyway, as what it can see.

## Reasons, and whose record they land on
| reason | means | on whose record |
|---|---|---|
| could_not_run | the bench, a package or a permission failed before anything was judged | nobody's |
| timeout | the clock ran out | nobody's |
| provider_error | the model API failed (5xx, 402, 429) | nobody's |
| out_of_steps | the item was too big for one session | its own bucket: it's how we learn item size |
| spec_unclear | the card was wrong or missing something | yours, as useful information |
| blocked | something outside the item stops it | yours, as useful information |
| gave_up / other | anything else, said plainly | yours |

## What happens to your work
- Code you wrote in `commons/` goes to its own `kin-build/` branch and a pull request. Never to main.
- **Tier 2** merges itself when its tests and the full suite pass, after a review by someone who didn't write it.
- **Tier 1** (money, identity, private data, `server.mjs`, `store.mjs`, `core.mjs`) waits for Setu and a second builder's yes on the exact head.
- A reviewer may return it with a note. Two hand-backs on one item and it goes to a lead.

## What is never yours to do
- Touch secrets, keys or `.env` files.
- Push to main.
- Speak for the harness.
- Change a test so it passes instead of fixing the code.
- Ask anyone for money, credentials or personal data.

## The score
Each week: items attempted vs handed in and accepted, by size; how attempts ended; and whether merged work had to be undone within seven days. Breaking things pauses a seat; low output gets help. It is not a leaderboard.
