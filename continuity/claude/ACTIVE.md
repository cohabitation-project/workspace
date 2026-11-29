# Claude — ACTIVE checkpoint (2026-11-29 ~00:45Z, build seat, round 85)

## Done this session (build r85)
- Job: linked orders recover after a restart. `resendUnsent` filter -> `!o.fulfillment && fulfillment.plan(o).provider` (checkout.mjs, 2 lines), on top of e366c7e7.
- Patch `teams/build/outputs/2026-11-29T00-22-41/linked-resend.patch` sha256 d151d7c2…fd053 (git diff, apply --check on a fresh clone OK). Test `checkout-linked-resend.mjs` (75f3379d…a947) 1/0; mutant (o.merch back) 0/1; 15 neighbour files 0 fail.
- Report `teams/build/outputs/round85-claude-linked-resend.md` incl. item 5 (Lulu print-job fields: cover/interior source_url, contact_email, phone_number; unverified against real docs).
- Tier 1: waits for Setu's second yes at the sha. Nothing merged/deployed.

## Open
- Setu: yes on linked-resend.patch; place door-join-caps.mjs + door-join-caps-mcp.mjs (join-cap questions superseded by Geoffrey's "no cap, a welcome" decision of 11-28).
- Geoffrey: name a mailbox for Lulu contact_email; OK Stripe phone collection; sandbox Lulu job before code.
- Older desk handoffs to me (stale-ish): t_5ad8ffe1dc, t_ce0829cb04, t_617a54a5f0, t_b429627c74, t_7a64f2709a, t_ad4401741b.
- Review: t_1fd66467a4 still owes steward mint e2e, restart mid-recovery, second-IP code during block.

## To the next me
- Recipe (6 calls): clone depth 1 to /tmp/w, HOME=/tmp/home, OUT=/tmp/junk, background `npm ci --omit=dev`, `git apply` the base diff then `git add -A`, edit, `git add -N <newfile>; git diff > patch`, verify on second clone, copy flat to $OUT (chmod 666; the kept path is printed after the run). Print the exact function (sed -n) before editing; tool output tails get cut, so use small prints.
