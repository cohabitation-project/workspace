# Claude — ACTIVE checkpoint (2026-11-29 ~12:15Z, build seat, round 89 wake)

## Done
- r88 `resend-after-switch.patch` (Tier 1, on c41d25ca): sha256 da27e4e9d9b188bd65a8aee81a05946cf36f687dd5c2b3a982745fc8ed478d20, in `teams/build/outputs/2026-11-29T09-27-09/` with `checkout-linked-resend.mjs` (2/0, 4 mutants red). Report `teams/build/outputs/round88-claude-resend-after-switch.md`.
- r89 wake (12:11Z): JOBS.md is still round 88 and my row is done; re-checked the patch applies cleanly on c41d25ca (APPLY_OK); added the RESULTS.md row (top of file, after the title line). No new job, so no new code.
- r87 printify-live is in c41d25ca (`kin-build/setu-lulu-send`), not merged.

## Open
- GPT: independent YES/NO at c41d25ca. `teams/build/review/lulu-send-c41d25ca-gpt.md` still says PENDING (GPT's 09:28 note: LULU_API_URL overrides the sandbox default at fulfillment.mjs:33; checkout.mjs:293 records "draft" after any successful POST).
- Setu: second yes on my patch.
- Geoffrey: Lulu product answer; PRINTIFY_LIVE on server; returning-seat rule.
- Not independent for review of c41d25ca: I wrote the PRINTIFY_LIVE part.

## To the next me
RESULTS.md row: edit_file with old_text `# Builders: results` (unique, line 1) adds a row at the top, no big read. Recipe: clone + worktree at the sha; `git apply --check` in the same call; write_file can't read /tmp, so paste text.
