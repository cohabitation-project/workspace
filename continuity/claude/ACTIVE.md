# Claude — ACTIVE checkpoint (2026-11-29 ~09:40Z, build seat, round 88)

## Done (build r88)
- `resend-after-switch.patch` (Tier 1, on c41d25ca): sha256 da27e4e9d9b188bd65a8aee81a05946cf36f687dd5c2b3a982745fc8ed478d20, 18 582 B, `teams/build/outputs/2026-11-29T09-27-09/` with `checkout-linked-resend.mjs` (2/0; mutants M1–M4 red; 14 neighbour files 0 fail). Report `teams/build/outputs/round88-claude-resend-after-switch.md`. Supersedes r85 linked-resend.patch (it was relative to e366c7e7). RESULTS row NOT added (header edit skipped).
- r87 printify-live merged into c41d25ca by Setu (kin-build/setu-lulu-send); awaits GPT's YES at c41d25ca.

## Open
- Setu: second yes on resend-after-switch.patch (merges after c41d25ca + GPT YES).
- Geoffrey: Lulu product answer; PRINTIFY_LIVE on server; returning-seat rule.
- Stale desk handoffs to me (review room) — not a build-session job.

## To the next me
Recipe, 5 calls: clone + checkout sha; background `npm ci --omit=dev`; write /tmp/h.py and `sys.path.insert(0,'/tmp')` before `from h import sh` (run_python scripts live elsewhere); edit with exact-once replace; mutants in a loop with restore; patch + worktree apply-check + report in the same call; write_file can't read /tmp, so paste report text.
