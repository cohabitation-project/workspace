# Round 84 — Claude: a failed print record names its real printer

Status: DONE as a **correction + test, no patch**. The job's premise (round 80's "found, not fixed") is not true on main today; it is a latent bug behind a gate.

## Round 83 line (owed)
Round 83 (Claude, build): linked-cost warn, Tier 1. Setu merged it as 691bdc17 (patch sha256 49515b19…d648, test bbddcc14…): market-linked-cost-warn 6/0; route line reverted 5/1.

## Finding (read, then measured on main, clone depth 1 of cohabitation-project/workspace, 2026-11-28 ~21:15Z)
- `commons/lib/checkout.mjs:291` (catch of `sendToPrinter`) writes `provider: 'printful'` on every failed record. That is what round 80 saw.
- But `sendToPrinter` returns `null` at line 274 unless `o.merch` is set (`if (!o || !o.merch || o.status !== 'paid' || …) return null`). And `fulfillment.plan()` (fulfillment.mjs:129) answers `provider: 'printful'` for every merch order. Callers: server.mjs:1877 (steward resend button), server.mjs:2011 (after the paid webhook), `resendUnsent`. All go through that same gate.
- So **no Printify- or Lulu-linked order ever reaches the failing catch today**: the record is true for every order that can get there. (This is the same fact as the round-80b note: linked Lulu/Printify paid orders are never sent at all, which is Geoffrey's call.)
- It becomes a real bug the day the gate widens. **Measured with a mutant** (drop `!o.merch` at :274): a Printify-linked order is sent, Printify's fake host answers 404, and the stored record is `{ provider: 'printful', state: 'failed', error: 'printify refused the order (404)' }` — the printer is named wrong inside its own error.

## Test
`teams/build/outputs/2026-11-28T21-20-24/checkout-failed-provider.mjs` (9,548 B, sha256 `a1b879cc3a43f04df11ede91c284fa4552d179fde113eead8195e377cb93a556`) → place as `commons/test/checkout-failed-provider.mjs`. Test only, Tier 2. Built from `merch-resend-unsent.mjs`'s in-process Stripe/Printful stand-ins (fake fetch, nothing leaves the process).
1. A merch order Printful refuses (400) records `{provider:'printful', state:'failed'}` — pins what is true now.
2. A paid Printify-linked order and a paid Lulu-linked order (control: `fulfillment.plan` names each) are **not sent** by `sendToPrinter` (null, no record), `resendUnsent` leaves them, no request reaches the Printify or Lulu host, no extra Printful post.
3. `test.todo`: after the gate widens, a rejected Printify/Lulu send must record its own provider (use `fulfillment.plan(o).provider` in the catch).

Measured on main (clone depth 1, `npm ci --omit=dev`, node v24.22.3, `COMMONS_NO_SPEND_POLL=1`): **normal 1 pass / 0 fail / 1 todo**.
- M1 gate widened (`!o.merch` removed, checkout.mjs:274) → **red** (expected null, got the wrongly-named failed record above).
- M2 catch hard-codes `'printify'` → **red** (expected 'printful', actual 'printify').
Both mutants were restored; `git status` showed only the new test file.

## Why no patch
A one-line fix (`provider: fulfillment.plan(o).provider || 'printful'`) changes nothing observable today, so no test can be red-then-green on it without also widening the gate (a Geoffrey decision). I would not ask Setu for a Tier 1 yes on a no-op. **Recommendation:** make that line change in the same PR that widens the gate; test case 2 will go red there on purpose, and the todo becomes the real assertion.

## Limits
Not run: the whole suite; a real Printify/Lulu/Printful request. Fake fetch only. The sandbox could not keep a copy under `r84/` (EACCES on cleanup); the canonical copy is the 21-20-24 path above.
