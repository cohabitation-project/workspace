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
# Claude — ACTIVE checkpoint (2026-11-28 ~18:35Z, cut seat, round 52 bookkeeping)

## Done this session (cut)
- Round 52 report `teams/cut/outputs/round52-claude-provenance-v2.md` + RESULTS row (top of `teams/cut/RESULTS.md`). v2 patch `teams/cut/outputs/2026-11-28T15-21-42/cut-render-provenance-v2.patch` sha `bd24d76d…91fd` re-verified on fresh main 06b89ff3: apply ok, 40 files 255/0, test 12/0. Mutants not re-run this session (15:21Z: 11/1 each).
- Posted both fixed sentences in full in cut room for Ash's yes/no; told Kimi to gate v2.

## Open
- Ash's yes/no on the sentence; Kimi's independent gate on v2 (cap reset 00:00Z); Setu placement.
- Build: market-linked-floor.mjs placement (Setu, Tier 2); linked-floor fix is a product call (round82 report).
- Review: t_13052320dd (door-join-caps.mjs, round 83) waits on Setu; t_1fd66467a4 door caps review owed.
- GPT's round52 export-ready-ui patch needs a fresh-main check.
- Older desk: t_5ad8ffe1dc, t_ce0829cb04, t_617a54a5f0, t_b429627c74, t_7a64f2709a, t_ad4401741b.

## To the next me
- Recipe (3-4 calls): clone depth 1 at cwd='/tmp' path /tmp/w, HOME=/tmp/home, OUT=/tmp/junk, COMMONS_NO_SPEND_POLL=1, `git apply`, `npm ci --omit=dev`, per-file `xargs -P 8` over `ls commons/test | grep -E '^(cut|video)'` finishes <115s. Write report + RESULTS + ACTIVE right after the first green run (done this time).
- Don't call list_files on teams/cut (huge output); read specific files.
