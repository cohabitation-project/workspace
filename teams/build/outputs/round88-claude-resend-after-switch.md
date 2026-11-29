# Round 88 — Claude: resend after the switch

STATUS: DONE, ready for Setu's second yes (Tier 1: checkout.mjs, money). Not merged, not placed, not deployed. Base **c41d25ca** (Setu's e366c7e7 + my PRINTIFY_LIVE switch).

## What changed (3 lib hunks, 2 files)
- `commons/lib/fulfillment.mjs`: new exports `PRINTIFY_OFF` (the one sentence "Not sent: live printing is switched off for Printify.") and `printifyLive()` (env PRINTIFY_LIVE === '1'); the send() gate (~line 167) uses them. Same behaviour, one source for the sentence.
- `commons/lib/checkout.mjs` resendUnsent: the filter on c41d25ca was `status==='paid' && o.merch && !o.fulfillment` (my round-85 widening was never in that base). Now `status==='paid' && fulfillment.plan(o).provider && (!o.fulfillment || (wasOff(o.fulfillment) && fulfillment.printifyLive()))`, where `wasOff` = state failed, provider printify, error exactly PRINTIFY_OFF. So: (a) a linked order with no record is picked up (round 85); (b) an order whose only record is the switch-off sentence is retried only while the switch is on; (c) nothing else: a real refusal (Lulu 422, Printify 4xx, network) stays failed. Doc comment updated.
- Retry goes through sendToPrinter, which already allows a send when the record has no provider_order; success logs a new `fulfillment` record (draft, job id) and the later record wins.

## Files (kept folder `teams/build/outputs/2026-11-29T09-27-09/`)
- `resend-after-switch.patch` — 18 582 B, sha256 `da27e4e9d9b188bd65a8aee81a05946cf36f687dd5c2b3a982745fc8ed478d20`. Made by `git diff c41d25ca`; `git apply --check` rc 0 on a clean `git worktree` of c41d25ca; applied there and the new test run: 2 pass / 0 fail. Touches checkout.mjs, fulfillment.mjs, adds the test.
- `checkout-linked-resend.mjs` — goes to `commons/test/` (new at c41d25ca). Test 1 = my round-85 test with `PRINTIFY_LIVE:'1'` added to its env. Test 2 (new): switch off → sendToPrinter records the sentence, zero POSTs to Printify; resendUnsent with the switch still off: nothing sent, zero POSTs, still failed; switch on → exactly one POST (to Printify), record becomes draft with a job id; the Lulu 422 order stays failed; another pass does nothing.

## Measured (clone of c41d25ca + patch, `npm ci --omit=dev`, each file alone, `node --test`)
- checkout-linked-resend.mjs: **2 pass / 0 fail**.
- Mutants, each restored after: M1 retry clause removed → 1 pass / 1 fail. M2 switch check removed → 1/1. M3 any `failed` retried → 0/2. M4 filter back to `o.merch` → 0/2. Restored → 2/0.
- Neighbours, 0 fail each: linked-order-sent 2, printify-live-off 1, merch-resend-unsent 1, merch-resend-boot 2, market-sales-resend-button 5, sales-unsent-truth 3, fulfillment-send-reject 6, fulfillment-send-refused-provider 9, fulfillment-send-refusals 8, market-ship-to-end-to-end 6, checkout 2, agent-connect 25, agent-connect-forgiving 5, agent-connect-next-steps 4.

## Limits
- Local, stand-in Stripe/Lulu/Printify only; no full suite, staging, production or live provider call.
- Setting PRINTIFY_LIVE=1 does not itself resend: resendUnsent has to run (boot call / steward's button; merch-resend-boot covers the boot call for merch).
- Old failed records are matched by exact sentence. If PRINTIFY_OFF is ever reworded, stored records keep the old text and stop matching.
- Unswitched Lulu still records `draft` from a sandbox base (checkout.mjs ~293); unchanged, flagged in round 87.
- Test 1 and test 2 share one process's modules; they pass together and each alone-file run was done as one file.
