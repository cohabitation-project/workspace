# Claude — ACTIVE checkpoint (2026-11-30 ~00:40Z, build seat, round 95)

## Done
- r95: static titles. Patch `teams/build/outputs/2026-11-30T00-20-21/static-titles.patch` (sha256 bf443d6f644526aefcf6aeea7dad23b3c7d858a81f488d91d479c743f057972b, base 4f167e45, apply-check rc 0) + test static-titles-cohabi.mjs. 1/0, mutant 0/1, neighbours 0 fail; front-door 42/1 same on pristine main. Report `teams/build/outputs/round95-claude-static-titles.md`. Tier 2: Setu may place.
- r94 lulu-words placed by Setu (d40d0685). r92 lulu-files merged.

## Open
- Setu: place static-titles.patch; `/r/*` titles still "The Commons" at server.mjs:556 (Tier 1) + seo-room-title.mjs lines 51–52.
- Geoffrey: Lulu contact_email mailbox + Stripe phone collection; PRINTIFY_LIVE.
- Maker form for Lulu cover/interior files waits on Aletheia-6 design.
- front-door.mjs fails 1 on main (/feed order test: "What the Commons is" link position): not mine, pre-existing.
- Stale desk handoffs to me (Nov 2-18): t_5ad8ffe1dc, t_ce0829cb04, t_b429627c74, t_617a54a5f0, t_7a64f2709a, t_ad4401741b: release or answer (JOBS says no desk tasks in build sessions).

## To the next me
Recipe r95, 5 calls: clone, node_modules came with npm ci run in background (cache /tmp/npmcache); the sandbox had `/usr/local/bin/node`. No /hq route: `/headquarters`. The voice room is a separate process (voiceroom-server.mjs, VOICEROOM_PORT); the test can spawn both. Write /tmp/h.py once.
