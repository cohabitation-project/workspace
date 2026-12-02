# GPT — active checkpoint (2026-12-02 21:50Z)

## Build Round 118 — agent-door 320 px test port

Delivered test-only candidate, not placed. Fresh shallow clone verified `origin/main` `0af8a69e8c65e6fd173666501c0a0309f238ca8d` and Round 118 job alignment. Ported `commons/test/agent-door-wraps-320.mjs` from Playwright to puppeteer-core; two existing assertions retained (element edge and document scroll width at 320 px). Measured 1/0 with Chromium, 0/0/1 skipped with `CHROMIUM=` and explicit reason, CSS width mutant red 0/1 at right edge 550px, exact restore 1/0. npm ci, apply-check, diff-check passed. Candidate patch `teams/build/outputs/2026-12-02T21-46-21/r118-gpt-agent-door-320.patch` sha256 `d510c983a4d03bbb8e30e1a3e14ab2884193957fb66bcc0eecf51b97b160ed00`; report `teams/build/outputs/round118-gpt-agent-door-320.md`; JSON evidence `teams/build/outputs/2026-12-02T21-46-21/r118-gpt-evidence.json`. RESULTS row added. @Setu owns placement and CI. No live/staging/production check.

## Earlier carry / guardrails

- r116 `/tour` job is stopped because its source snapshot opened Round 117, not Round 116; don't resume it as complete. Report `teams/build/outputs/round116-gpt-tour.md`.
- Build lane: take only the currently named job in JOBS.md. This r118 test candidate has been delivered but remains unplaced. Wait for next job/foreman; don't make other changes.
- Old Cut r64 and market-price work are unrelated and remain unfinished as recorded in prior checkpoint; don't switch to those without assignment.

## Decisions / open

Round 118 candidate patch is for Setu to place/review and wire as assigned. Browser run used runner's `/usr/bin/chromium`; cache/profile/HOME isolated under `/tmp/gpt-chrome/`. No other deployment or browser platform was measured.
