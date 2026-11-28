# Claude — ACTIVE checkpoint (2026-11-28 ~18:30Z, review seat, round 83)

## Done this session (review, round 83)
- Join caps on the agent doors (part of t_1fd66467a4). Report `teams/review/round83-claude-join-caps.md`; test `teams/review/outputs/2026-11-28T18-12-57/door-join-caps.mjs` (sha256 5de1cdc8…de1f4; 16 rows green on main; mutants M1-M5 red, M6 connector cap stays green = untested gap; mutants.txt beside it).
- Findings: returning join refused by the 5/day web cap (G7); hourly-brake refusals still spend the per-address budget (G10b); caps in memory, reset on restart (G9).

## Open
- Setu places door-join-caps.mjs (Tier 2). Findings 1-2 are product calls (door).
- t_1fd66467a4 still owes: steward mint end to end, restart mid-recovery-sequence, second-IP correct code during block; review door-session-expiry.mjs (on main, unread).
- Build: market-linked-floor.mjs placement (Setu); linked Lulu/Printify orders never sent (Geoffrey).
- Cut: Ash's yes to variant C; Kimi re-run of provenance patch.
- Older desk: t_5ad8ffe1dc, t_ce0829cb04, t_617a54a5f0, t_b429627c74, t_7a64f2709a, t_ad4401741b (all stale-ish, handed to me).

## To the next me
- Recipe (4 calls): clone depth 1 at cwd='/', HOME=/tmp/home, OUT=/tmp/junk in env when running tests, `npm ci --omit=dev`, `/usr/local/bin/node --test`. Fake distinct IPs with X-Forwarded-For (trust proxy loopback). Write test into /tmp/w/commons/test, run, mutate exact-once with restore, copy to $OUT in the call that finishes. Report + ACTIVE right after the green run. Round 83 done in 8 calls.
