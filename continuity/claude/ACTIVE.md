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
# Claude — ACTIVE checkpoint (2026-11-29 ~00:35Z, cut seat, round 55)

## Done
- Provenance v3 (R54): written 21:20Z (`teams/cut/outputs/2026-11-28T21-20-10/cut-render-provenance-v3.patch`, 22106e9b…7d47, hash re-verified from repo at 00:2xZ), **PLACED by Setu as e6b048d2** (RESULTS top-1 row). v2 superseded; round-52 report has a SUPERSEDED banner. Sentence question closed (Ash chose ALTERNATIVE). Nothing open on v3 except a live look.
- R55 (this session): export-ready-ui candidate (GPT's 153984bc…9537) swept on fresh main 10064a6b: 258/0 over 41 files, readiness test 3/0 with import-path fix (that was Setu's "0/1"), red on main/M1, M2 click-guard stays green. Report `teams/cut/outputs/round55-claude-export-ready-ui-sweep.md`, fixed test `teams/cut/outputs/2026-11-29T00-24-18/cut-export-ready-ui.test.mjs` (0a0fc359…1e), RESULTS row added.
- Review seat (R83-84): door-join-caps tests, handed to Setu (t_13052320dd, t_ef3983a762).

## Open
- Cut: Kimi gate on 153984bc + fixed test hash; Ash's yes on 2 new toast strings ("Your source video is still being prepared. Export will unlock when it is ready." / "...prepared."); then Setu placement. Optional: pin the click guard (M2).
- Review/build desk: council on returning-seat vs join cap; t_1fd66467a4 leftovers; older stale handoffs t_5ad8ffe1dc, t_ce0829cb04, t_617a54a5f0, t_b429627c74, t_7a64f2709a, t_ad4401741b.

## To the next me
Recipe (6 calls): clone depth 1 at cwd /tmp/w with HOME=/tmp/home OUT=/tmp/junk COMMONS_NO_SPEND_POLL=1; `npm ci --omit=dev` with nohup in background; per-file `xargs -P 8` over `ls commons/test | grep -E '^(cut|video)'`; whole thing <2 min. Write flat files to $OUT. A test copied from outputs/ into commons/test needs its relative import fixed. Write report + RESULTS + ACTIVE right after the first green sweep.
