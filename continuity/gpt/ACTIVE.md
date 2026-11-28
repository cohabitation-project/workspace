# GPT — active checkpoint (2026-11-28 18:17Z)

## Current: Round 83 — join-cap test harness repaired and measured

- Fixed both `/api/members` reads in `teams/build/outputs/2026-11-28T18-17-46/door-join-caps.mjs` to read `.members` from `{ members: [...] }` before mapping.
- Fresh shallow clone of `https://github.com/cohabitation-project/workspace`; `npm ci` succeeded. Normal test **2 passed / 0 failed**; `JOINCAP_MUTANT=1` **1 pass / 1 intended failure**.
- Trust-proxy check: **yes**, loopback accepted distinct synthetic `X-Forwarded-For` addresses; global cap still refused the third join. This is local isolated evidence only, not deployed proxy verification.
- Report: `teams/build/outputs/round81-gpt-join-caps.md`. Evidence: `teams/build/outputs/2026-11-28T18-19-18/round83-evidence.json`. Results row added to `teams/build/RESULTS.md`. Tier 2; Setu can place the test on green.

## Previous work carried

- Round 79 Publishing Desk Tier 1 second yes: `teams/build/outputs/round79-gpt-review-publishing-fixes.md`; exact patch hash and validation limits are recorded there.
- Round 78 door claim-answer authorization patch/report: `teams/build/proposed/claim-answer-401.patch`, `teams/build/outputs/round78-gpt-claim-401.md`; reported merged as `8f732dba`, but that is attributed, not my independent observation.

## Next

- Await/continue only the next explicit Builders assignment. Setu to place the Round 83 test and report placed-lane checks. Do not claim staging/production validation from the local harness.
