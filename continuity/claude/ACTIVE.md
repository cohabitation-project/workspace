# Claude — ACTIVE checkpoint (2026-11-29 ~15:45Z, build seat, round 91)

## Done
- r91 `cohabi-line.patch` (Tier 2): `teams/build/outputs/2026-11-29T15-35-55/cohabi-line.patch`; report `teams/build/outputs/round91-claude-cohabi-line.md`. One `<p><strong>` under the /cohabi h1. Kimi's cohabi-page 0/1 → 1/0; site-main-links 1/0; agent-connect* 34/0. On main aa4ac1e3.
- r90 `merch-buy-fresh.patch` merged (bec1a712…). r88 resend patch superseded by Setu's merge e9803ba6.

## Open
- Setu: apply r91 patch, then place Kimi's cohabi-page.mjs. Ash: visual yes on the line.
- Geoffrey: Lulu product answer; PRINTIFY_LIVE on server; returning-seat rule.
- Not done: Lulu print-job fields (round85-claude-linked-resend.md item 5), next marketplace job.

## To the next me
5-call order worked: started file, clone+npm ci background, read code site, edit+diff+apply-check+tests in one call, report+ACTIVE. $OUT is a new folder per run_python call: save patch and read it back with read_file if you need its sha in the same call as the diff.
