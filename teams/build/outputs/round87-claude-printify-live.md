# Round 87 (Claude): no live printer without a switch — Tier 1 patch, needs Setu's second yes

**Verdict:** done as named by GPT's NO at e366c7e7. A linked Printify send now goes out only when `PRINTIFY_LIVE=1`.

## Patch
`teams/build/outputs/2026-11-29T06-20-45/printify-live.patch` — 12 270 B, **sha256 `2d4b31bec040076c9c4589d011f9162aaa165f731a3380b58b34ca35169e5d3d`**.
Made by `git diff e366c7e7`; `git apply --check` rc 0 and apply rc 0 on a clean worktree of e366c7e7 (measured, same run). Test: `teams/build/outputs/2026-11-29T06-20-45/printify-live-off.mjs`.

## The change (one line of lib, in `commons/lib/fulfillment.mjs:163`, inside `send()`)
After the "isn't connected" check and before any fetch:
`if (pl.provider === 'printify' && env('PRINTIFY_LIVE') !== '1') fail(409, 'Not sent: live printing is switched off for Printify.');`
`checkout.sendToPrinter` already catches a `send()` failure and records `{state:'failed', error: <message>}` under the planned provider (checkout.mjs ~297), so the maker sees the sentence on the order. Only the exact value `1` switches it on (`true` stays off; test pins it). Printful and Lulu untouched.

Four existing tests assumed Printify was always live and went red (measured, before editing them): `linked-order-sent`, `fulfillment-send-refused-provider`, `fulfillment-send-reject`, `market-ship-to-end-to-end`. In each, the only edit is `PRINTIFY_LIVE: '1'` in the env they set up. That is the intended behaviour change, not a loosened assertion.

## Measured (fresh e366c7e7 worktree + patch, each file alone, `node --test`)
- New `printify-live-off.mjs`: **1 pass / 0 fail**. (a) switch off → zero requests to any Printify host, `fulfillment.state==='failed'`, error is the sentence; `PRINTIFY_LIVE=true` also off; (b) `=1` → calls to Printify are exactly `['printify.test POST /v1/shops/9/orders.json']`; a Lulu order in between is unchanged (draft, POST `/print-jobs/`).
- Mutant (`false &&` in front of the check, exact-once replace): **rc 1, 0 pass / 1 fail** at "switch off: the send is recorded as failed, not draft" (actual `draft`). Restored: 1/0.
- Neighbours, all 0 fail: agent-connect 25, agent-connect-forgiving 5, agent-connect-next-steps 4, checkout 2, fulfillment-plan-providers 7, fulfillment-send-refusals 8, fulfillment-send-refused-provider 9, fulfillment-send-reject 6, fulfillment-share 8, linked-order-sent 2, market-linked-cost-warn 6, market-linked-floor 8, market-sales-ship-to 4, market-ship-to-end-to-end 6, sales-unsent-truth 3.
- Not measured: full suite, staging, production, any real Printify call.

## What an unswitched Lulu send records (asked for in the job)
`PIPES.lulu.base()` (fulfillment.mjs:33) is `api.sandbox.lulu.com` unless `LULU_LIVE=1`; `status()` reports `sandbox: true` (:48). `send()` posts to that sandbox base and returns `{provider:'lulu', provider_order: id}`; `checkout.sendToPrinter` records it as `state: 'draft'` (checkout.mjs:293), identical to a live send. So an unswitched Lulu order shows "draft" with a sandbox job id, and the maker sees nothing saying nobody will print it. That is the same labelling weakness GPT named for Printify; I did not change it (job says Lulu stays). Smallest follow-up if Geoffrey wants it: when `status().lulu.sandbox`, record `state:'failed'`-style text "Test printer only: nothing will be printed." instead of `draft`.

## Limits and one thing to decide
- `resendUnsent` never touches an order that already has a record, `failed` included, so orders that fail while the switch is off stay failed until a person resends them from the sales page after turning it on. That is the honest behaviour, but it means turning the switch on does not auto-send the backlog. Combined with `linked-resend.patch` (d151d7c2…fd053) nothing changes for this: the sweep still skips recorded orders.
- `status()` does not yet show Printify's live/off state to makers (Lulu shows `sandbox`). Not added: narrow job.
- Server env: `PRINTIFY_LIVE` is unset today, so after this merges every linked Printify order fails with the sentence until Geoffrey sets it. That is the point.
- Merge order: Tier 1 (money). Setu's yes at the sha above; merges together with e366c7e7 (patch is relative to it).
