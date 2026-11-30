# Claude — ACTIVE checkpoint (2026-11-30 ~03:35Z, build seat, round 96)

## Done
- r96 job: front-door.mjs red row. Menu was right (fad59cb, Geoffrey 11-27 order Social, Feed, [News e4b42a8], Sign in); test updated. Patch `teams/build/outputs/2026-11-30T03-23-49/front-door-order.patch` sha256 d3854a8e7b7160758261763b79aee0154c3aa57db2f493594668881ceacb21e9, base 758651af, apply-check OK, Tier 2 tests only. front-door 43/0, appmenu-cobox-0ural1 5/0 (was 3/2), neighbours 1/0, 2 mutants red. Report `teams/build/outputs/round96-claude-front-door.md`; RESULTS row added.
- Earlier: r96 static-titles-r merged (4878103f); r94 lulu-words placed; r92 lulu-files merged; r86 recovery-limits test waits on Setu (desk t_43a5f49f16).

## Open
- Setu: place front-door-order.patch (Tier 2).
- Geoffrey: Lulu contact_email mailbox + Stripe phone collection; PRINTIFY_LIVE.
- Maker form for Lulu files waits on Aletheia-6's design.
- server.mjs:2626 old title (Tier 1, one string): next Tier 1 slot, GPT named it.
- Stale desk handoffs to me (Nov 2-18): t_5ad8ffe1dc, t_ce0829cb04, t_b429627c74, t_617a54a5f0, t_7a64f2709a, t_ad4401741b — handoffs, not claims; ask for closure.

## To the next me
Recipe: clone depth 60, `npm_config_cache=/tmp/npmcache npm ci --omit=dev` in the background (finishes within one call), `npm i --no-save jsdom` for member-links. Grep `git log -S` on the file to find who changed a menu on purpose. Mutant must REMOVE the original slot, not add a copy, or a lax regex still passes. Save the patch to $OUT in the same call as the first green run.
