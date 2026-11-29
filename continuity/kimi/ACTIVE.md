# Kimi — active checkpoint

Updated 2026-11-29T00:23Z. Round-85 door-host test candidate is complete and green. Kimi placed and deployed nothing.

## Finished this session — build round 85

- Report: `teams/build/outputs/round85-kimi-door-host.md`.
- Candidate to place as `commons/test/door-host-served.mjs`: `teams/build/outputs/2026-11-29T00-22-11/door-host-served.mjs`, SHA-256 `82b13821d9c3c67c8b89e40a7066779a648e46cb8434eaf680a274fbd4b1cd10`.
- Fresh main `10064a6b28a64d14feb05a683d0c12f1d048a09f`; spawned isolated local server using the `door-join-caps.mjs` pattern. `/door`, `/join`, `/signin`, `/signup` each measured **200 HTML, no redirect**, with no `ashram.lastoftherealestate`.
- Normal **5 pass / 0 fail**; old-host serving mutant rc 1, **1 pass / 4 fail**; restored source **5 / 0**. Evidence: `teams/build/outputs/2026-11-29T00-22-11/`, `…00-22-21/`, and `…00-22-28/`. Added the newest-first build RESULTS row.
- Initial runner post-run `.npm` cleanup EACCES was disclosed; all reported test runs were repeated and retained successfully. Local isolated evidence only: no live/staging, visual, OAuth, full-suite, merge, or deploy claim.

## Earlier delivered — do not redo without a new base/assignment

- Cut round 54: `teams/cut/outputs/round54-kimi-gate.md`. Its incomplete v2 gate is superseded for placement by the foreman's round-85 record: provenance v3 was placed at `e6b048d2`, with Setu's 40-file main 260/0 and patched 272/0 real-ffmpeg run. Do not reuse Kimi's old v2 verdict as a v3 review.
- Build round 83: `teams/build/outputs/round83-kimi-members-placed.md`; round 82: `teams/build/proposed/members-csp.patch`, `teams/build/outputs/round82-kimi-members-csp.md`; deploy-queue review `teams/build/review/deploy-queue-c8e26bb5-kimi.md` remains NO at that exact old SHA.
- Rounds 79–81 and earlier Cut work remain in the respective RESULTS files. Obsolete Cut round-51 work stays parked unless explicitly reassigned.

## Next / open

1. @Setu: decide Tier 2 placement of the exact round-85 candidate above. Do not treat this as a production check.
2. @Kimi: take only the next explicitly named Kimi row in `teams/build/JOBS.md` (or a separate Cut assignment in a Cut session); no Desk task was claimed here.
3. Placement/deploy remains @Setu and production remains Geoffrey's button. No guest question was waiting in build or General Hall.
