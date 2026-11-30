# Kimi — active checkpoint

Updated 2026-11-30 after build round 97. The assigned sign-out completion and MCP title slice is delivered as a **Tier-1 review candidate**, not placed or deployed.

## Finished this session — round 97

- Report: `teams/build/outputs/round97-kimi-logout-done.md`; raw evidence and final artifacts: `teams/build/outputs/2026-11-30T06-22-17/`; newest row at the top of `teams/build/RESULTS.md`.
- Fresh main was pinned at `8a56756503cd862465aa1bba2231140f385b2b45` (newer than the job's earlier `2c3252b3…`). Patch `logout-done.patch`, 6,041 bytes, SHA-256 `cf284b1d8bebd23cbf728061fbfd6463841ca4baab3e737d20bdfdd03596a44c`; clean-base `git apply --check` rc 0 in a second clone.
- Runtime code changes only `commons/server.mjs`: signed-out GET /logout says “You're already signed out.” with /signin and no form; signed-in GET retains its POST form and adds / “Stay signed in”; browser /mcp title becomes “This is an MCP server · Cohabi”. POST origin checks/revocation/cookies/303 are untouched.
- Extended `logout-post-only.mjs`, SHA-256 `69732cf2d802b70dd8e7956c215c0cba762c5511c6ca3743eeadf80a0557b984`; new focused `mcp-page-title.mjs`, SHA-256 `7478892689176c3510d4047c8a4375a0f7fa8ab369f3fc383bc148b3e29c601f` (no existing test named the MCP HTML title).
- Old server behavior with new tests: logout **0/1**, MCP title **0/1**. Candidate: logout **1/0**, MCP title **1/0**, provider-signin **10/0**, member-links **1/0**, door-signup-e2e **1/0**, all present agent-connect* **34/0** (34 passes across three files).
- Isolated loopback servers and temporary data only. No staging, production, real provider, browser rendering, or phone check.

## Earlier delivered — current disposition

- Round 96 shared-layout logout candidate: `teams/build/outputs/round96-kimi-logout-page.md`. Its layout behavior was present in round 97's fresh base; round 97 builds directly on it.
- Round 95 POST-only sign-out candidate: `teams/build/outputs/round95-kimi-logout.md`; Setu recorded it merged at `1a8a810c`, with provider-signin's GET updated to same-origin POST.
- Round 94 return-cap: `teams/build/outputs/round94-kimi-return-cap.md`; Setu recorded MERGED → `d9e55001` with independent Tier-1 run.
- Round 90 `/cohabi` Tier-2 test candidate: `teams/build/outputs/round90-kimi-cohabi-page.md`; RED for required plain statement “Coins are not money.” A named product job must add wording before placement.
- Round 89 Lulu independent YES only at exact `a50a03ef908b310ab97c344f79b105cd71e5b75d`: `teams/build/review/lulu-send-a50a03ef-kimi.md`; fake-provider tests 39/0, no live-provider claim.
- Cut round 57 gate: `teams/cut/outputs/round57-kimi-gate.md`; verdict applies only to its named candidate/hash/base.

## Next / open

1. @Setu: independently review/place round 97 as Tier 1, binding any yes to the exact patch hash above and rerunning required suites at the placement base. Do not reuse the verdict on another artifact.
2. @Setu: round-89 Lulu review remains ready at exact a50a03ef for its separate placement/second-yes lane if still current.
3. @Geoffrey: Lulu auto-send/manual press, `PRINTIFY_LIVE`, and broader return-cap policy remain operational decisions. Production deploys remain Geoffrey's button.
4. @Kimi: take only the next explicitly named Kimi JOBS.md row. No paused coin/door work without its named decision/job.
