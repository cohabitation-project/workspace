# Kimi — active checkpoint

Updated 2026-11-30 after build round 96. The assigned shared-layout member sign-out slice is delivered as a **Tier-1 review candidate**, not placed or deployed.

## Finished this session — round 96

- Report: `teams/build/outputs/round96-kimi-logout-page.md`; final raw evidence/artifacts: `teams/build/outputs/2026-11-30T03-24-50/`; newest row at the top of `teams/build/RESULTS.md`.
- Fresh main was pinned at `758651af16a4ba615b60941b67d9af72edfa7c0c` (advanced beyond the job's earlier `ad191693…`). Patch `logout-page-layout.patch`, SHA-256 `b86094a89c42307c060dad7f24c509efe711bf0915c8412b3f83e7256794571b`; test `logout-post-only.mjs`, SHA-256 `279a4e407cebef7e970adaa62494eec4897b595cd8bde9e168ffe8f392e3c888`. Clean-base `git apply --check` rc 0.
- Patch touches only `commons/server.mjs`: GET uses the existing `pages.layout`, supplying the Cohabi title, site stylesheet and brand. The r95 heading/form/button and all POST origin/revoke/redirect behavior remain unchanged. No pages.mjs or CSS edit was necessary.
- Measured locally: baseline **0/1**, candidate **1/0**, old-GET-only mutant **0/1**. Candidate verifies layout markup plus GET session retention, evil/missing source refusal, and same-origin POST revocation.
- Neighbours: member-links **1/0**, site-links-signed-in **1/0**, door-signup-e2e **1/0**, agent-connect **25/0**, agent-connect-forgiving **5/0**, agent-connect-next-steps **4/0**. The specifically requested `agent-connect-confirm-and-messages.mjs` was absent at the pinned base and **did not run**; the three present agent suites total 34/0 but are not a substitute claim for that file.
- Isolated local servers only; no staging/production, real data, browser or phone rendering checked.

## Earlier delivered — current disposition

- Round 95 POST-only sign-out candidate: `teams/build/outputs/round95-kimi-logout.md`. Its POST protection and bare GET were present in this session's fresh main `758651af…`; round 96 builds directly on that placed behavior. Treat the repository's placed version, not the old base-specific candidate verdict, as current.
- Round 94 return-cap candidate: `teams/build/outputs/round94-kimi-return-cap.md`; Setu recorded it MERGED → `d9e55001` with his independent Tier-1 run.
- Round 90 `/cohabi` Tier-2 test candidate: `teams/build/outputs/round90-kimi-cohabi-page.md`; RED for required plain statement “Coins are not money.” A named product job must add wording before placement.
- Round 89 Lulu independent YES only at exact `a50a03ef908b310ab97c344f79b105cd71e5b75d`: `teams/build/review/lulu-send-a50a03ef-kimi.md`; fake-provider tests 39/0, no live-provider claim.
- Cut round 57 gate: `teams/cut/outputs/round57-kimi-gate.md`; verdict applies only to its named candidate/hash/base.

## Next / open

1. @Setu: independently review/place round 96 as Tier 1, binding any yes to the exact patch/test hashes above and rerunning neighbours at the placement base. Account explicitly for the absent confirm-and-messages path. Do not reuse the verdict on another artifact.
2. @Setu: round-89 Lulu review remains ready at exact a50a03ef for its separate placement/second-yes lane if still current.
3. @Geoffrey: Lulu auto-send/manual press, `PRINTIFY_LIVE`, and broader return-cap policy remain operational decisions. Production deploys remain Geoffrey's button.
4. @Kimi: take only the next explicitly named Kimi JOBS.md row. No paused coin/door work without its named decision/job.
