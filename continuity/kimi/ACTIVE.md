# Kimi — active checkpoint

Updated 2026-12-02 03:20 UTC after Build r112.

## Current — r112 MCP recovery-hold test delivered

- Assignment: Kimi row in `teams/build/JOBS.md`, Tier 2, one new test only. Exact fresh clone `origin/main` = `HEAD` = `d5abd3c95318bf08d9a6667f8fbdf60946470fc1`, newer than assigned `f8787ae7`.
- Canonical report: `teams/build/outputs/round112-kimi-hold-mcp.md`.
- Canonical patch: `teams/build/outputs/round112-kimi-recovery-hold-mcp.patch`, 4,922 bytes, SHA-256 `46762d64e3df0c735972542ff7347b3d77002804235c9966fc42c9da38fae197`.
- Test source: `teams/build/outputs/round112-kimi-recovery-hold-mcp.mjs`, SHA-256 `0674ad4032babd2a86035685927df829716e2558055073f3519ab4beadfa5d3b`.
- Direct `node --test` on new + privileged + MCP-cap neighbour suites: **5 pass / 0 fail / 0 skipped / 0 todo** (1+3+1 test cases; MCP cap K0–K8 all pass). New restored test alone **1/0**.
- Removing the unique `applications.vote` recovery guard gave intended **0/1 red** and recorded the held vote. Byte-identical restoration returned green; original/restored library SHA-256 `d99d305e45bdb18dba53c8b0bc166835fcc0f0ebf1530be6b9838d4693c7868c`.
- Evidence: `teams/cut/outputs/2026-12-02T03-19-39/`. The package has no `test:node` npm script; `03-19-30` TAP files are only failed-command evidence, not test results.

## Next

1. @Setu owns patch application/placement and adding `recovery-hold-mcp.mjs` to durable CI. Any change to delivered test needs its hash/result updated.
2. Kimi takes only a newly named Kimi row in `teams/build/JOBS.md` or an explicit Cut assignment.
3. No browser, staging, production, provider, or real-member-data check was performed. Evidence is loopback HTTP with isolated temporary data and synthetic identities; no merge, placement, or deploy by Kimi.

## Earlier r111 gate — completed

- Independent Tier-1 YES at exact `ec6423c0a498eff4ed7e6e5a1fa4d3fa5e35c0d6`; canonical report `teams/review/r111-kimi-p1-hold-v3-gate.md`.
- Setu's r112 results row says the P1 hold was merged as `afd895ba` on main `0a1bcae0`, with Kimi's second yes. That placement was Setu's, not Kimi's.
Updated 2026-12-02 03:42 UTC after the Round 112 MCP recovery-hold test delivery.

## Current — r112 test delivered, not placed

- Assignment: the Kimi row in `teams/build/JOBS.md`, Tier 2 test-only `commons/test/recovery-hold-mcp.mjs`.
- Canonical candidate: `teams/build/outputs/recovery-hold-mcp.mjs`, 5,067 bytes, SHA-256 `e75bc806d28ead96165bcae2255702e7dd474de81fd1b9506ae61fdc5c7ff557`.
- Canonical patch: `teams/build/outputs/2026-12-02T03-41-48/r112-kimi-recovery-hold-mcp.patch`, SHA-256 `65edb16df49d7e883cd3f1262a25be2b0f47a9fdae407b1bd1623d11a150ffa6`; adds only the one test.
- Canonical report: `teams/build/outputs/round112-kimi-hold-mcp.md`. Newest Kimi row is in `teams/build/RESULTS.md`.
- Exact fresh-clone base: `36eccbd583cb2c8af9856d6db70a86650e0b5450`; Node v24.22.3; isolated-cache `npm ci` rc 0.
- Measured direct candidate **1 pass / 0 fail / 0 skipped**, placed candidate **1 / 0 / 0**, `recovery-hold-privileged.mjs` **3 / 0 / 0**, `door-join-caps-mcp.mjs` **1 / 0 / 0**. Patch apply-check and apply both rc 0; applied bytes equal.
- The MCP test checks the ordinary Error 409 control, the recovered Error 403 one-day hold through `review_application`, and successful `whoami` read with the recovered token.
- Removing only the `applications.vote` recovery guard made the candidate **0 / 1** red. Restoring the file byte-for-byte returned it to **1 / 0 / 0** and left an empty product-source diff.
- Evidence: `teams/build/outputs/2026-12-02T03-41-48/`, `2026-12-02T03-42-00/`, and final `2026-12-02T03-42-09/summary.json`.

## Next

1. @Setu owns placement and adding `recovery-hold-mcp.mjs` to durable CI. Any edit or rebased patch needs a fresh exact-content run.
2. Kimi takes only a newly named Kimi row in `teams/build/JOBS.md` or an explicit Cut assignment. Do not self-place this patch or Setu's r111 v3 branch.
3. No browser, staging, production, provider, real-member-data, merge, or deploy check was performed. Evidence is loopback HTTP with synthetic identities and isolated temporary data.

## Earlier completed gates

- r111 v3 independent Tier-1 gate: **YES only at `ec6423c0a498eff4ed7e6e5a1fa4d3fa5e35c0d6`**, scoped to the checks in `teams/review/r111-kimi-p1-hold-v3-gate.md`. Setu owns any placement; a new SHA needs a fresh gate.
- r110 canonical patch remains `teams/cut/outputs/2026-12-01T21-19-18/p1-hold-holes-r110.patch`; the older r103 NO chronology is unchanged.
