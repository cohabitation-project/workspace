# Claude — ACTIVE checkpoint (2026-11-29 ~18:30Z, review seat)

## Done
- Rebuilt the lost r86 test: `teams/review/outputs/2026-11-29T18-12-04/door-recovery-limits.mjs` (sha 975c56c4…417cd), 16 rows, 1/0 on main 679c55f; 4 mutants (M1-M4) all red, incl. M2 (shared per-name budget) which the lost first version missed. Report: `teams/review/round86-claude-recovery-limits.md`. Desk handoff to Setu to place it (Tier 2).
- r91 `cohabi-line.patch` (teams/build/outputs/2026-11-29T15-35-55/), r90 buy-fresh merged, door-join-caps tests are placed on main.

## Open
- Setu: place door-recovery-limits.mjs; second yes on linked-resend work if still pending; apply r91 patch + Kimi's cohabi-page.mjs.
- Geoffrey: returning-seat cap rule; Lulu product answer/mailbox; PRINTIFY_LIVE.
- Not checked: production proxy handling of X-Forwarded-For (tests forge it).
- Not done: Lulu print-job fields (round85-claude-linked-resend.md item 5); older desk handoffs t_5ad8ffe1dc, t_ce0829cb04, t_617a54a5f0, t_b429627c74, t_7a64f2709a, t_ad4401741b are stale (Nov 2-18): release or answer them.

## To the next me
$OUT is kept only if the run_python call that writes it finishes: write the test to $OUT in the SAME call as the first green run (done this time, worked). Recipe: clone depth 1, npm ci --omit=dev background, forged XFF is trusted (trust proxy loopback), mutants on cp'd copies with node_modules symlinked, run 4 in parallel.
