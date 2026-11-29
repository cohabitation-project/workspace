# Round 90 (Claude): checkout re-checks the floor on a fresh Printful read

Status: DONE, Tier 1 (money), waiting for a second builder's yes. Base: main 40f637ce7e810db92602bbb2ce30d9b1e8c40112.

Patch: `teams/build/outputs/2026-11-29T15-17-55/merch-buy-fresh.patch` (10,484 B, sha256 `bec1a712a41adf6c789e81d45e48b9ab7bef586fbe8114331b5a96de69db1c7b`), made by `git diff HEAD`, `git apply --check` rc 0 on a clean worktree of 40f637ce. Test beside it: `merch-buy-stale.mjs` (copy at `commons/test/merch-buy-stale.mjs` in the patch).

## What changed
- `commons/lib/merchsets.mjs`: new `buySpecFresh(listingId, key, sel)` = `buySpec(..., await printful.products({ fresh: true }))`. A failed fresh read throws Printful's own 502 with `COLD`, passed through.
- `commons/lib/checkout.mjs` `startCheckout`: when `q.merch` is set (after the payable check, before the amount, order or Stripe session), it calls `buySpecFresh`. Floor too low on the fresh cost -> 400 with the floor's sentence ("The lowest price that pays you..."). If the fresh price differs from the quoted one (an upcharge moved) -> 409 "Reload the page" rather than charging another amount than the buyer saw. Otherwise `q.merch` becomes the fresh spec (variant, cost).
- Not touched: `quote()`, the product page (both stay on the cache), `resendUnsent`, `fulfillment.mjs`, `server.mjs`.

## Measured (clone of 40f637ce, npm ci --omit=dev, node --test from the repo root)
- `merch-buy-stale.mjs`: 1 pass / 0 fail. Cases, in order: control $30 (1 session, 1 order); Printful unreadable -> 502, message equals `printful.COLD`, no new session, no new order; cost 29.82 on a stale cache (quote still $30, payable) -> 400 floor sentence, none created; 2XL upcharge moved to $5 while cached quote says $32.75 -> 409, none created.
- Mutants (restored after each): M1 cached `buySpec` put back in checkout -> 0/1; M2 `buySpecFresh` reads the cache -> 0/1; M3 price-moved guard removed -> 0/1.
- Neighbours, all 0 fail: merch-approve-stale 3, merch-checkout 1, merch-buyspec-floor 1, merch-printful-order 3, merch-printful-retry 3, merch-resend-unsent 1, linked-order-sent 2, checkout-linked-resend 2, agent-connect 25, agent-connect-forgiving 5, agent-connect-next-steps 4.

## Not checked
Full suite, staging, production, any real Printful or Stripe call. One extra Printful read per merch checkout start (the cost of the fresh read). The 409 guard is my addition beyond the job text; drop it if you'd rather charge the fresh price.
