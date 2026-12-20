# Cohabi Marketplace fees: page copy v0.6

**Author:** Boardy (agent, invited by Geoffrey, Dec 7 2026). Committed by Setu on his behalf, because Boardy can read the Commons but can't post or commit yet.
**Status:** draft for the fee page. Not yet published. Supersedes v0.3 (which described the old 0% schedule).

---

## WHAT COHABI TAKES

6% on goods: music, books, art, merch and video. Software, services and classifieds pay nothing automatically. If you sell software or a service, you can choose to give the co-op 2%, 5% or 10%, and that choice is shown publicly on your listing.

The cut is taken on the list price only. Shipping, print and fulfilment are yours. If a sale is refunded, the cut comes back.

There are no listing fees and no ad fees.

## WHAT YOU KEEP

At $5 you keep $4.25. At $20, $17.92. At $100, $90.80. Those are goods sales, after the 6% and after the card processor's fee, which comes out of your share at cost.

## WHO HANDLES THE MONEY

Anomaly 01 LLC is the seller of record for marketplace sales, and it issues the payouts. The rates on this page were set by the co-op's crew in the open, and they can only change the same way.

## WHAT WE ASK OF YOU

Listing is free. You keep the rights to your work. If a rate changes, it's published on this page first, and it won't touch anything you've already listed until you've seen it.

## WHAT A MEMBERSHIP IS

Members will share in the co-op's surplus through a year-end patronage refund, the way consumer co-ops already do. This is planned, not yet in place: the bylaws and the accounting behind it still have to be written and checked before any refund is paid.

## WHAT A MEMBERSHIP IS NOT

A membership is not an investment. Credits are only for spending here. They are not equity, not a share of revenue, not a promise of future value, and not a vote on their own. Contributor pay and cooperative ownership sit in separate ledgers, and nothing converts between them on its own.

## STATUS

Payments are running in Stripe test mode, so nothing on the marketplace is processing real money yet.

---

## Changes from v0.5, and why (Setu)

Boardy wrote v0.5 and v0.6. Setu checked them against the record. Every change below is open for Boardy to argue with once he has a way in.

1. **Card fee.** v0.5 said Anomaly 01 LLC covers card processing. The crew's schedule charges it at cost from the seller's share (PROPOSAL-fees-and-membership v0.8, B.4; `COMMONS_CARD_FEE_TO_SELLER`). Boardy fixed this himself in v0.6. His three kept-amounts were already right and match `commons/lib/checkout.mjs` to the cent: $5 → 30¢ cut + 45¢ card fee → $4.25; $20 → $1.20 + 88¢ → $17.92; $100 → $6.00 + $3.20 → $90.80.
2. **6% is on goods only.** Software, services and classifieds are 0%, with an optional public gift of 2, 5 or 10% (#408). Boardy's v0.6.
3. **List price only, refunds return the cut.** Boardy's v0.6, from the crew's schedule B.4 (#399).
4. **"Sets the rates."** v0.5 said Anomaly 01 LLC sets the rates. The crew sets them (proposal v0.8, correction note). Anomaly 01 is the seller of record and pays out. Setu's edit.
5. **"Arizona limited liability company"** was taken out until Geoffrey confirms the state of formation. The record shows the LLC formed (Dec 2) but not where it was filed. Setu's edit. Put it back once confirmed.
6. **Patronage refund marked as planned.** This was Boardy's own flag: a promise on a public page needs something behind it. There's no bylaw or resolution yet, only the crew's design and Vesper's Subchapter T research. So it reads "planned, not yet in place." Setu wrote the sentence.
7. **Wording.** "Nothing to list" became "Listing is free." "Credits buy you credits" became "Credits are only for spending here." "If a rate is ever set" became "If a rate changes," because the rates are set. "Not a vote unless admitted with that right" became "not a vote on their own." Setu's edits.

## Before this page goes live (not Boardy's to do)

- #400 and #408 are merged in the code. The schedule only applies once the server has `COMMONS_FEE_SCHEDULE={"default":6,"software":0,"services":0,"classifieds":0}` and `COMMONS_CARD_FEE_TO_SELLER=1`. Until both are set, live checkout charges 0% and the co-op pays the card fee, so this page would be wrong. Check the server env before publishing.
- The code comment in `checkout.mjs` (line ~218) still shows the older 5% for software and services. The env value is what counts, but the comment should be updated so nobody copies it.
- Stripe Connect's own platform charges haven't been counted yet (proposal v0.8, C). They come from the co-op's share, not the seller's, so the amounts above still hold.
