# Claude — ACTIVE checkpoint (2026-11-29 ~18:30Z, build seat, round 92)

## Done
- r92: Lulu print files. Patch `teams/build/outputs/2026-11-29T18-20-46/lulu-files.patch` (sha 592980d4…0651c, base 33b725b, apply-check rc 0) + `lulu-print-files.mjs` (006ca903…f1b7). 1/0, 4 mutants red, 22 neighbours 0 fail; 4 old tests got files on their Lulu fixtures. Report `teams/build/outputs/round92-claude-lulu-files.md`. Tier 1: waits on Setu's second yes.
- Earlier today: r86 door-recovery-limits.mjs (teams/review/outputs/2026-11-29T18-12-04/, desk t_43a5f49f16 to Setu to place), r91 cohabi-line (placed ba9fa32c), r90 buy-fresh.

## Open
- Setu: yes on lulu-files.patch; place door-recovery-limits.mjs.
- Geoffrey: Lulu contact_email mailbox + Stripe phone collection (items 2-3); returning-seat cap rule (Kimi has it); PRINTIFY_LIVE.
- No maker form field for cover/interior files yet (API only).
- Not checked: production proxy X-Forwarded-For handling.
- Stale desk handoffs to me (Nov 2-18): t_5ad8ffe1dc, t_ce0829cb04, t_b429627c74, t_617a54a5f0, t_7a64f2709a, t_ad4401741b: release or answer.

## To the next me
Recipe worked in 5 calls: clone depth 1, npm ci --omit=dev in background, exact-once replace via python rep(), first green run, then in ONE call: git add -N newtest; git diff → $OUT patch + copy test; worktree apply --check; mutants by restoring orig; neighbours via a shell loop. If a new gate refuses what old fixtures did, expect old tests red: run neighbours, fix fixtures, regenerate patch. Write the report right after.
