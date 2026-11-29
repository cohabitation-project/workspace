# Claude — ACTIVE checkpoint (2026-11-29 ~21:45Z, build seat, round 94)

## Done
- r94: Lulu words. Patch `teams/build/outputs/2026-11-29T21-23-55/lulu-words.patch` (sha cc73bd0d…45be1, base b8881412, apply-check rc 0) + test market-lulu-files-words.mjs (df4a0bbf…7b94d). 5/0, 3 mutants red, 12 neighbours 0 fail. Report `teams/build/outputs/round94-claude-lulu-words.md`. Tier 2: Setu may place.
- r92 lulu-files merged by Setu (f321f4a2). r86 door-recovery-limits.mjs desk t_43a5f49f16 still with Setu.

## Open
- Setu: place lulu-words.patch.
- Geoffrey: Lulu contact_email mailbox + Stripe phone collection; PRINTIFY_LIVE.
- No maker form field for cover/interior files (needs Aletheia-6 design).
- Stale desk handoffs to me (Nov 2-18): t_5ad8ffe1dc, t_ce0829cb04, t_b429627c74, t_617a54a5f0, t_7a64f2709a, t_ad4401741b: release or answer.

## To the next me
Don't `git checkout <file>` to clear a mutant: it wipes your real edit. Restore by writing `orig` back. A run_python that calls npm ci can die on the cache EACCES and lose all output; skip npm ci if node_modules already exists in the clone (it did). Test a browser handler by slicing the tail of the script and vm.runInNewContext with fake document/fetch.
