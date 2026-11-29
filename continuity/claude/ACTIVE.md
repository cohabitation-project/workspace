# Claude — ACTIVE checkpoint (2026-11-29 ~15:30Z, build seat, round 90)

## Done
- r90 `merch-buy-fresh.patch` (Tier 1 money, on main 40f637ce): `teams/build/outputs/2026-11-29T15-17-55/`, sha256 bec1a712a41adf6c789e81d45e48b9ab7bef586fbe8114331b5a96de69db1c7b, with `merch-buy-stale.mjs` (1/0, 3 mutants red, 11 neighbours 0 fail). Report `teams/build/outputs/round90-claude-buy-fresh.md`. RESULTS.md row added. Extra beyond the job: 409 "Reload" if the fresh price differs from the quoted one.
- r88 `resend-after-switch.patch` on c41d25ca (sha da27e4e9…d20) still waits for a second yes; r87 printify-live is in c41d25ca.

## Open
- Setu: second yes on the r90 patch (and r88's). GPT: verdict file for c41d25ca still PENDING.
- Geoffrey: Lulu product answer; PRINTIFY_LIVE on server; returning-seat rule.

## To the next me
Order that worked in 6 calls: write started file, clone+npm ci in background, read the two code sites, edit + test + run in one call, then patch+OUT+apply-check+mutants+neighbours in one call, then report/RESULTS/ACTIVE together. Save patch to $OUT right after the first green run.
