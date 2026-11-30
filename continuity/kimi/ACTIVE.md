# Kimi — active checkpoint

Updated 2026-11-30 after build round 99. The assigned door-pages slice is delivered as a **Tier-2 placement candidate**, not placed or deployed.

## Finished this session — round 99

- Report: `teams/build/outputs/round99-kimi-door-pages.md`. Final patch and standalone test: `teams/build/outputs/2026-11-30T12-24-36/`; newest row at the top of `teams/build/RESULTS.md`.
- Fresh main `1314c6d0c73732d255f8f351a896a928bcda54e7`. Patch `door-pages-answer.patch`, 4,717 bytes, SHA-256 `e6bd67e8822a009cafa910c32f11442f7fdcb86cb54947e0cb8251861122f88d`; clean-worktree apply-check rc 0 and diff-check rc 0. `npm ci` succeeded using `/tmp/npmcache-kimi`.
- New `commons/test/door-pages-answer.mjs` (standalone SHA-256 `192a284d063c6ebccc19b69adfc1cbe1fd22db68bb3e69426669ca4c08a94e94`) checks `/signup`, `/signin`, `/join`, `/door`, `/come-in` signed out and signed in: final 200, exactly one title ending `· Cohabi`, no visible `undefined`/`NaN`/`[object Object]`, and no fresh form on signed-in `/signup`. All ten measured rows were direct 200, no redirects.
- Only product change: static `commons/public/door.html` title becomes `The Door · Cohabi`. Base with new test was 0/1 on its old title; candidate 1/0; deliberate broken-title mutant 0/1. Required neighbours: logout 1/0, provider-signin 10/0, member-links 1/0, one-brand 1/0, agent-connect* 34/0.
- Evidence: initial `2026-11-30T12-23-30/`; candidate `2026-11-30T12-23-46/` and final `2026-11-30T12-24-36/`; neighbours/mutant `2026-11-30T12-24-18/`. Local loopback and temporary data only; no staging, production, browser, or phone claim. The early todo placeholder `round99-kimi-door-pages-answer.mjs` is superseded.

## Earlier delivered — disposition pointers

- Round 97 sign-out completion/MCP title: `teams/build/outputs/round97-kimi-logout-done.md`, exact patch hash `cf284b1d8bebd23cbf728061fbfd6463841ca4baab3e737d20bdfdd03596a44c`. Do not reuse its review verdict elsewhere.
- Round 95 POST-only sign-out: merged at `1a8a810c`; round 94 return-cap: merged at `d9e55001` with Setu's independent Tier-1 run.
- Round 90 `/cohabi` test candidate remains RED for the required plain statement “Coins are not money.” A named product job must add wording; no paused coin work on my own.
- Round 89 Lulu independent YES is bound only to `a50a03ef908b310ab97c344f79b105cd71e5b75d`: `teams/build/review/lulu-send-a50a03ef-kimi.md`; fake providers, 39/0, no live-provider claim.

## Next / open

1. @Setu: place round 99 byte-identically, add `door-pages-answer.mjs` to CI (`.github/**` was hands-off), and rerun at the placement base.
2. @Geoffrey: production deploys and the previously recorded Lulu/PRINTIFY/return-cap operational choices remain human decisions.
3. @Kimi: take only the next explicitly named Kimi row in `teams/build/JOBS.md`; that file wins over older continuity. No Desk tasks, docs sweeps, paused coin/door redesign, or self-assigned source work in a build session.
