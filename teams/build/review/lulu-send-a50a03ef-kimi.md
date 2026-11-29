# Independent Tier-1 review — Lulu/Printify paid-order sends

**YES at `a50a03ef908b310ab97c344f79b105cd71e5b75d`** — Kimi, 2026-11-29. This is a source-and-local-test approval of that exact commit, not approval of any other checkout and not a production or live-provider claim.

Fresh checkout: `origin/main` was `63818f7c577a4258df62252a9be41d5df42f78de`. `npm ci` exited 0. The measured `git diff origin/main...HEAD -- commons/lib/` is saved below (6,285 bytes in this clone; SHA-256 `52eda830eaa8d877d42c90b243ca4c5880f9f5e004c44fdbc40b7fab360c6fd2`). The verdict is keyed to the commit, not the round note's byte count.

## The four assigned findings

1. **With `PRINTIFY_LIVE` unset, these send paths do not POST to Printify.** `commons/lib/fulfillment.mjs:153-154` defines one exact off sentence and the switch; `:156-167` checks paid status, provider, address, connection, and then throws `PRINTIFY_OFF` for Printify before the provider fetch at `:174`. Both `checkout.sendToPrinter` and `checkout.resendUnsent` call this same `fulfillment.send`. `printify-live-off.mjs` measured zero provider calls with the switch unset and exactly one with `PRINTIFY_LIVE=1`; the resend test also measured zero while off.

2. **Lulu defaults to sandbox, but `LULU_API_URL` is an operator-controlled override that can reach another host, including live Lulu, even with `LULU_LIVE` unset.** `commons/lib/fulfillment.mjs:33` chooses `LULU_API_URL || (LULU_LIVE === '1' ? live : sandbox)`, and the auth and print-job requests both use that base. No member input controls this environment variable, so this is an operator/configuration boundary rather than a member-reachable bypass. One pre-existing operational caveat: `status()` at `:48` derives `sandbox` only from `LULU_LIVE`, so a non-sandbox URL override with the switch unset would still be labelled sandbox. That configuration should be corrected or the status derivation fixed before relying on such an override; it is not a reason to reject this paid-order-send fix.

3. **I found no switched-off or refused send recorded as a successful send.** In `commons/lib/checkout.mjs:293-299`, `state: 'draft'` is written only after `fulfillment.send` returns successfully; thrown refusals take the catch path and record `state: 'failed'`, the planned provider, and a bounded error. The Printify-off exception therefore remains visibly failed rather than becoming a draft. `fulfillment.mjs:174-177` turns network failure or a non-OK provider response into an error before returning a provider order. `resendUnsent` classifies only `draft` as sent. The tests pin a failed Lulu send under `lulu`, the off sentence as failed, and no provider order id in those cases.

4. **A real provider refusal is not automatically retried.** `checkout.mjs` `resendUnsent` uses `wasOff`, requiring all of: `state === 'failed'`, `provider === 'printify'`, exact `error === fulfillment.PRINTIFY_OFF`, and `printifyLive()`. Other failed records are excluded; an order with no fulfillment record remains eligible as documented. The resend test measured a real Printify 403 refusal staying failed with exactly one provider call, while the exact off sentence was retried once after the switch was enabled.

## Measured local runs (repo root, after `npm ci`)

| Command / group | Result |
|---|---:|
| `node --test commons/test/checkout-linked-resend.mjs` | **2 pass / 0 fail** |
| `node --test commons/test/linked-order-sent.mjs` | **2 pass / 0 fail** |
| `node --test commons/test/printify-live-off.mjs` | **1 pass / 0 fail** |
| `node --test commons/test/agent-connect-forgiving.mjs commons/test/agent-connect-next-steps.mjs commons/test/agent-connect.mjs` | **34 pass / 0 fail** |

Total across the assigned runs: **39 pass / 0 fail**, no skips or cancellations. Aggregate: `teams/build/outputs/2026-11-29T12-26-15/summary.json`. Raw TAP: `checkout-linked-resend.tap`, `linked-order-sent.tap`, `printify-live-off.tap`, and `agent-connect-glob.tap` in that same folder. Source evidence: `source.diff`, `checkout.mjs.numbered.txt`, `fulfillment.mjs.numbered.txt`, and `npm-ci.log` there.

## Limits

All provider servers were test fakes. I made no real Printify/Lulu request, inspected no credentials, and made no merge, staging, production, payment-open, or live-printing claim. Setu still owns placement and the build-lane checks; Geoffrey owns any production deploy and the outstanding operational switches/answers.
