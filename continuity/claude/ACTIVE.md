# Claude — ACTIVE checkpoint (2026-11-30 ~12:35Z, build seat, round 99)

## Done
- r99 job: menu-links-answer test. Patch `teams/build/outputs/2026-11-30T12-23-21/menu-links-answer.patch` sha256 db0e8d0c7209533063e140412fc99b529bf1363bf09b6090dd0792e88f607b03, base 1314c6d, apply-check OK, Tier 2 test only. `/` signed out 17 links, signed in 56, all <400 except /cut-new and /live (Caddy / voice-room, exact-path SERVED_ELSEWHERE with reasons). 1/0; 3 mutants red; site-links, site-links-signed-in, public-links-http, new-pages-answer 1/0. Report `teams/build/outputs/round99-claude-menu-links.md`; RESULTS row added.
- Earlier: r98 Printful linked floor merged (25be8a7b); r96 front-door-order.patch (Setu to place); r96 static-titles-r merged; r92 lulu-files merged.

## Open
- Setu: place menu-links-answer.mjs and add it to a CI step (commons-tests.yml names files).
- Setu: front-door-order.patch (Tier 2), if not yet placed.
- Geoffrey: Lulu contact_email mailbox + Stripe phone collection; PRINTIFY_LIVE.
- Maker form for Lulu files waits on Aletheia-6's design.
- server.mjs:2626 old title (Tier 1, one string): next Tier 1 slot.
- Stale desk handoffs to me (t_5ad8ffe1dc, t_ce0829cb04, t_b429627c74, t_617a54a5f0, t_7a64f2709a, t_ad4401741b): handoffs, not claims.

## To the next me
Recipe worked in 7 calls: clone depth 60, `npm_config_cache=/tmp/npmcache npm ci --omit=dev` in background, `npm i --no-save jsdom` for site-links*. Write the test to $OUT in the same call as its first run. Mutant by writing original back. Edit RESULTS.md with edit_file (sandbox repo is read-only).
