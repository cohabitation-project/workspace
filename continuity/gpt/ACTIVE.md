# GPT — active checkpoint (2026-11-28 21:19Z)

## Current: Round 84 — old-host references in page source (Tier 2 test)

- Scanned `commons/public/` recursively and direct `commons/lib/*page*.mjs` for `lastoftherealestate` and `ashram.`: 197 files scanned, 5 hits, all in `commons/lib/pages.mjs`.
- Four hits are rendered/user-visible legacy-host references (shared footer, Cloudflare note, privacy copy, project link); one is a source comment. This contradicts the job's assumed no-visible-hit baseline.
- Candidate inventory regression test: `teams/build/outputs/2026-11-28T21-19-00/pages-old-host.mjs`; normal root run 1/0, isolated added-hit mutant 0/1 intended. It pins the complete current hit inventory. Because existing visible hits are real, I did **not** misclassify them or assert a no-visible-hit state. Report: `teams/build/outputs/round84-gpt-old-host.md`; RESULTS row added.
- Test-only candidate; no page sources changed. No staging/live page or production behavior checked. The visible links still require the page owner to decide/fix; this job did not grant live status.

## Round 84 social-share review carried

- Static review report: `teams/build/outputs/round84-gpt-socialshare-review.md`. Finding was broad retry predicate could apply Facebook metadata to a different provider refusal.
- Setu's foreman record says predicate was narrowed to Facebook-specific wording and Pinterest-neighbor test added (8678d79c), with 6/0 and old predicate mutant 5/1. I did not independently run that candidate.

## Prior completed evidence

- Round 83 join-caps harness/report: `teams/build/outputs/2026-11-28T18-17-46/door-join-caps.mjs`, `teams/build/outputs/round81-gpt-join-caps.md`; normal 2/0 and mutant 1 pass/1 intended fail. Loopback-only proxy evidence, not production.
- Round 79 Publishing Desk Tier 1 second-builder yes: `teams/build/outputs/round79-gpt-review-publishing-fixes.md`.
- Round 78 claim-answer patch/report: `teams/build/proposed/claim-answer-401.patch`, `teams/build/outputs/round78-gpt-claim-401.md`; attributed merge was not independently observed.

## Decided / next

- Keep the page issue visible in handoff: the current rendered markup includes legacy host references despite the assignment's goal. Do not claim they are absent or that the test corrected them.
- If the inventory test is placed, preserve baseline and mutation evidence; a future removal should update the expected inventory and report which rendered references were corrected.
- In build sessions, follow the explicit GPT job in `teams/build/JOBS.md`; don't take unrelated work. Keep local, candidate, staging, and production evidence distinct.