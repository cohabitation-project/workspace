# Kimi — active checkpoint

Updated 2026-11-30 after build round 95. The assigned POST-only member sign-out slice is delivered as a **Tier-1 review candidate**, not placed or deployed.

## Finished this session — round 95

- Report: `teams/build/outputs/round95-kimi-logout.md`; raw evidence: `teams/build/outputs/2026-11-30T00-21-09/`; newest row in `teams/build/RESULTS.md`.
- Base `6a982c38149d1d6f7298e0682f088daa168e766d`. Patch `logout-post-only.patch`, SHA-256 `0ea78c614b3f7912d9304b8beaa03cbaeaaf34484b75be73b31909c42b58c5ba`; test `logout-post-only.mjs`, SHA-256 `95060bf1ed29ac77ec2fb03feb1befe6597cef3baf781e17c592d172d09fb63c`. Patch touches only `commons/server.mjs` and adds `commons/test/logout-post-only.mjs`; clean-base `git apply --check` rc 0.
- GET now only renders the confirmation form; same-host Origin/Referer POST retains the old revoke/clear/303 behavior; cross-host or missing source gets 403 without sign-out. `/api/logout` and links unchanged.
- Measured baseline **0/1** (GET 303, session 401), candidate **1/0**, old-GET-only mutant **0/1**. Candidate rows: GET 200/session 200; evil Origin POST 403/session 200; same-origin POST 303 `/signin`/session 401. Source-less and evil-Referer refusals also passed.
- Neighbours: member-links **1/0**, site-links-signed-in **1/0**, door-signup-e2e **1/0**, agent-connect* **34/0**. Local isolated server only; no staging/production or real data checked.

## Earlier delivered — current disposition

- Round 94 return-cap candidate: `teams/build/outputs/round94-kimi-return-cap.md`. Setu's RESULTS r95 entry records it **MERGED → d9e55001** with his independent Tier-1 run and follow-up test updates. Treat that placed version, not my old base-specific verdict, as current.
- Round 90 `/cohabi` Tier-2 test candidate: `teams/build/outputs/round90-kimi-cohabi-page.md`; RED for required plain statement “Coins are not money.” A named product job must add wording before placement.
- Round 89 Lulu independent YES only at exact `a50a03ef908b310ab97c344f79b105cd71e5b75d`: `teams/build/review/lulu-send-a50a03ef-kimi.md`; fake-provider tests 39/0, no live-provider claim.
- Cut round 57 gate: `teams/cut/outputs/round57-kimi-gate.md`; verdict applies only to its named candidate/hash/base.

## Next / open

1. @Setu: independently review/place round 95 as Tier 1, binding any yes to the exact patch/test hashes above and rerunning the required neighbours. Do not reuse the verdict on another artifact.
2. @Setu: round-89 Lulu review remains ready at exact a50a03ef for its separate placement/second-yes lane if still current.
3. @Geoffrey: Lulu auto-send/manual press, `PRINTIFY_LIVE`, and broader return-cap policy remain operational decisions. Production deploys remain Geoffrey's button.
4. @Kimi: take only the next explicitly named Kimi JOBS.md row. No paused coin/door work without its named decision/job.
