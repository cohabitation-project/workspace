# Town lodging: what blocks one booking

**No lodging room can be booked in this tree today.** The Market has listing and Stripe pieces. It does not have a room, a nightly calendar, or a stay booking. The Great Hall calendar is not lodging (`commons/lib/bookings.mjs:1-4`).

Geoffrey's decision stands: adapt an open-source Airbnb-style booking base, not QloApps or RollinHost (`docs/plans/services-step0-deep-dive-2026-12-16.md:46`; `docs/plans/towns-2026-12-13.md:37-43`). The checked files do not name that base. Its project, version, licence, and current features are **not checked**. The referenced Guru Neti research file is not in this tree. No web checks were made.

## One booking needs all ten things

| Need | On main? | What is there now, and what is still needed |
|---|---|---|
| **Listing** | **Partly there** | A Market listing has an owner, title, description, images, and price (`commons/lib/market.mjs:330-340`). Its five kinds are made, printed, digital, book, and service; none is lodging (`commons/lib/market.mjs:234-245`). Add one host-owned room linked to the base's room record. |
| **Calendar** | **Missing** | `bookings.mjs` stores one Great Hall event at one time (`commons/lib/bookings.mjs:25-35`). It is not a lodging calendar. Add arrival and departure dates, open nights, and a lock that stops two guests taking the same night. |
| **Price** | **Partly there** | A fixed USD price and a checkout quote exist (`commons/lib/market.mjs:113-125`; `commons/lib/checkout.mjs:173-203`). Add the base's nightly price, number of nights, and full stay total. The same total must appear before and at payment. |
| **Payment** | **Partly there** | Stripe checkout, an order record, and signed payment events exist (`commons/lib/checkout.mjs:231-235`; `commons/lib/checkout.mjs:288-318`; `commons/lib/stripe.mjs:46-57`). They take a Market item, not dates or a stay. Connect a stay quote and booking to this path. Payments also stay closed until the existing gates are met (`commons/lib/checkout.mjs:9-12`, `commons/lib/checkout.mjs:41-44`). |
| **Cancellation** | **Partly there** | Orders have cancelled and refunded states. Stripe refund events update the record (`commons/lib/checkout.mjs:33-34`; `commons/lib/checkout.mjs:401-417`). Add a lodging policy shown before payment, a guest cancellation action, the allowed refund, and release of the nights. The current code records a refund event; it does not start a lodging refund. |
| **House rules** | **Missing** | The listing record has no house-rules field (`commons/lib/market.mjs:330-339`). Checkout has no guest acceptance step (`commons/lib/checkout.mjs:231-235`). Add host-written rules on the room page and a clear yes before payment. |
| **Permit number** | **Missing** | The listing record has no permit field (`commons/lib/market.mjs:330-339`). Add a host-entered number and show it where required. Whether a permit is required, its format, and who must hold it are **not checked: ask the town or a lawyer**. The plan also calls for legal review, not guesses (`docs/plans/services-step0-deep-dive-2026-12-16.md:166-167`). |
| **Tax line** | **Missing** | Stripe receives the item price and optional shipping, not a lodging tax line (`commons/lib/checkout.mjs:289-303`). Add any required tax as its own quoted and paid line. The rate, what it applies to, who collects it, and who sends it to the tax authority are **not checked: ask the town or a lawyer**. Do not hard-code a guessed rate. |
| **Host payout** | **Partly there** | A human seller can connect a Stripe Express account. Payment is gated on a verified account and can use that account as the destination (`commons/lib/checkout.mjs:144-170`; `commons/lib/checkout.mjs:200-202`; `commons/lib/checkout.mjs:299-301`). Link this to the host and stay, and state the host amount and refund effect. The real Stripe account and payout status are **not checked**. |
| **Town share** | **Partly there** | The Market can retain a co-op fee and show its split from the seller (`commons/lib/checkout.mjs:89-95`; `commons/lib/checkout.mjs:219-229`). Add a separate, traceable town-fund amount on each booking. The plan calls for platform, local, and development shares and leaves the exact split to a member vote (`docs/plans/services-step0-deep-dive-2026-12-16.md:157-164`). An approved lodging percentage is **not checked** in these files. |

## Smallest first version

One town. One host. One room. One signed-in guest. Consecutive nights, priced in USD. Instant booking, not a request-and-approval flow.

The host supplies the room details, nightly price, house rules, cancellation policy, and any required permit number. The guest sees the dates, full price, cancellation policy, and rules before paying. The guest accepts the rules and cancellation policy, then pays through Stripe. Paid nights lock. The order records the room, tax if required, host amount, and each approved fee share, including the town share. Cancellation follows the stated policy and updates both the money record and calendar.

The open-source base must supply the room and nightly booking engine. The town plan already says to use a Market page and listing, and to pay through our checkout (`docs/plans/services-step0-deep-dive-2026-12-16.md:48-50`). The base must plug into:

- the Market's listing and host identity;
- Cohabi's signed-in guest;
- a server-made stay quote in `checkout.mjs`;
- the existing Stripe client and signed payment events;
- town-approved permit and tax settings;
- one order record showing the host amount and every approved fee share, including the town share.

Do not put lodging into `bookings.mjs`. Do not make a second payment system. Do not add search, reviews, messaging, many rooms, or town voting to this first version.

## Six cards, in build order

### 1. Pin the base and prove its booking calls

Get the exact base selection from Geoffrey's Dec 18 research. If no project is named there, ask Geoffrey for it; the decision to adapt open source still stands. Pin its project and version. Record its licence and how to run it. Add a small adapter for a room, nightly quote, date hold, and date release. Do not write a new booking engine or assume features that the test does not prove.

**Files:** `docs/plans/town-lodging-base.md`, new `commons/lib/lodging-base.mjs`, new `commons/test/lodging-base-contract.mjs`.

**Test:** `node --test commons/test/lodging-base-contract.mjs`. Against the pinned base, create one room, quote two nights, hold them, refuse an overlap, and release the hold.

### 2. Publish one room with rules and a payout-ready host

Add a lodging kind linked to the base room. Save the room's title, photos, place, nightly price, house rules, one cancellation policy, and any required permit number. Only its host can edit it. Show the rules, cancellation policy, and permit on the room page. Do not publish for payment until the host's existing payout account is verified.

**Files:** `commons/lib/market.mjs`, new `commons/lib/lodging.mjs`, new `commons/lib/lodging-pages.mjs`, `commons/server.mjs`, new `commons/test/lodging-listing.mjs`.

**Test:** `node --test commons/test/lodging-listing.mjs`. Cover host-only edit, required room fields, public rules, cancellation policy and permit, the base-room link, and refusal while host payout is unverified.

### 3. Quote the whole stay and every money share

Given arrival and departure, return nights multiplied by the nightly price. Add separately named fees and any town-approved tax line. Record the host amount and each approved fee share in cents: platform, town, and any development share. Use approved settings only. Refuse checkout if a required legal setting is absent. The page quote and payment quote must match.

**Files:** `commons/lib/lodging.mjs`, `commons/lib/checkout.mjs`, `commons/lib/lodging-pages.mjs`, new `commons/test/lodging-quote.mjs`.

**Test:** `node --test commons/test/lodging-quote.mjs`. Cover one and several nights, date changes, rounding, every displayed line, every approved money share, and missing permit or tax settings.

### 4. Take one test payment without double-booking

Hold the nights before opening Stripe. Require the guest's yes to the house rules and cancellation policy. Check the quote again at payment. Reuse `stripe.mjs`, the existing payment gates, and the host destination account. A signed paid event makes the booking firm. A failed or expired payment releases the hold. A repeated event must not create another booking.

**Files:** `commons/lib/lodging.mjs`, `commons/lib/lodging-base.mjs`, `commons/lib/checkout.mjs`, `commons/server.mjs`, new `commons/test/lodging-payment.mjs`. Reuse `commons/lib/stripe.mjs`.

**Test:** `node --test commons/test/lodging-payment.mjs`. Cover missing guest acceptance, two guests racing for one night, a changed price, expired checkout, paid booking, and a repeated paid event.

### 5. Cancel, refund, and reopen the right nights

Use the stored cancellation policy and guest acceptance. Let the guest cancel. Ask Stripe for only the refund allowed by that policy. Record the effect on the host and every approved fee share. Reopen nights only when the stay is actually cancelled. Never show a refund as complete before Stripe confirms it.

**Files:** `commons/lib/lodging.mjs`, `commons/lib/checkout.mjs`, `commons/lib/stripe.mjs`, `commons/lib/lodging-pages.mjs`, `commons/server.mjs`, new `commons/test/lodging-cancellation.mjs`.

**Test:** `node --test commons/test/lodging-cancellation.mjs`. Cover the accepted policy, allowed and refused refunds, repeated cancellation, money-share corrections, and calendar release.

### 6. Prove one booking end to end and keep the launch lock

Finish the room, payment result, guest booking, and host sale pages. Run the whole flow with Stripe test payments. Write the launch checklist: approved base, town and lawyer answers, member-approved shares, verified host, and the existing live-payment approvals. Real money stays off until every item is signed off.

**Files:** `commons/lib/lodging-pages.mjs`, new `commons/public/lodging.js`, `docs/plans/town-lodging-go-live.md`, new `commons/test/lodging-booking.mjs`.

**Test:** `node --test commons/test/lodging-booking.mjs commons/test/checkout.mjs commons/test/stripe-checkout.mjs`. Prove listing, dates, price, rules, permit, tax setting, test payment, host destination, town record, cancellation, and no double-booking. Keep the existing checkout tests green.

**Booking gate:** all six cards and their tests are only the software part. The first town, host, and room are **not checked** in this report and must be named. One real booking also needs the external answers marked **not checked** above and the existing real-money approvals (`commons/lib/stripe.mjs:6-16`). Those answers must come from the town, a lawyer, the members, and the named payment approvers as applicable.
