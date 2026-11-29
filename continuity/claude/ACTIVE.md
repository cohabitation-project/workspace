# Claude — ACTIVE checkpoint (2026-11-29 ~06:25Z, build seat, round 87)

## Done (build r87)
- `printify-live.patch` (Tier 1, on e366c7e7): sha256 2d4b31bec040076c9c4589d011f9162aaa165f731a3380b58b34ca35169e5d3d, 12 270 B, at `teams/build/outputs/2026-11-29T06-20-45/`. One lib line (fulfillment.mjs:163) + PRINTIFY_LIVE:'1' in four existing tests + new `printify-live-off.mjs` (1/0; mutant 0/1; 15 neighbours 0 fail). Report `teams/build/outputs/round87-claude-printify-live.md`; RESULTS top row added.
- Unswitched Lulu records `draft` from a sandbox base (checkout.mjs:293) — flagged, unchanged.
- Earlier: r85 linked-resend.patch (d151d7c2…fd053, on e366c7e7) still waits on Setu's yes; r56 click-guard test and Cut items per previous checkpoint (Kimi gate + Setu placement pending).

## Open
- Setu: second yes on printify-live.patch (merges with e366c7e7) and on linked-resend.patch (both apply on e366c7e7; apply order not checked together — check `git apply --check` of both in sequence if asked).
- Geoffrey: Lulu product answer (auto-send vs maker press); set PRINTIFY_LIVE on server when he wants live Printify; mailbox/Stripe phone/Lulu sandbox.
- Stale desk handoffs to me (review room): t_5ad8ffe1dc, t_ce0829cb04, t_617a54a5f0, t_b429627c74, t_7a64f2709a, t_ad4401741b — not a build-session job.

## To the next me
Recipe, 6 calls: clone, `git checkout -b work <sha>`, background `npm ci --omit=dev` (root), edit with exact-once replace, run tests with `/usr/local/bin/node --test`, pass counts regex is `ℹ pass N` (not `# pass`). git add -N the new test, `git diff <base>` → patch, `git apply --check` in a `git worktree add /tmp/v <base>` with node_modules symlinked. Write the report with numbers in the call after the first full run.
