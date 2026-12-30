# Bisbee Prerequisite 3: bulk food ordering and a co-op buying club

Desk item `t_2af67c5721` · research only, no code changed · written 2026-12-30.

**How to read this.** I read the Commons Market, checkout, fulfillment, ledger, groups and town-plan files in this tree. I had no web access. Claims about Open Food Network (OFN) are limited to what this repo already records; claims about Foodsoft are **not checked** because no file in this tree describes it. Every Commons Market claim below has a `file:line` citation. I did not run anything or change any code.

**The short answer.** Build a lightweight group-buy extension in the Commons Market for our own buying club and for the Tier 1 Courier handoff. OFN is the option the town plan already names, and the repo records it as actively maintained (v7.0.3, Dec 2026; `teams/municipal/town-stack-architecture-plan-2026-12-13.md:145`), but its exact workflow fit is not verified here, and it would be a second catalog/payment/identity system beside ours. Use OFN only where an existing food-hub partner already runs it; do not make our Courier handoff depend on an unverified integration.

## 1. License, stack, and hosting footprint

| Candidate | License | Stack | Hosting footprint | Evidence status |
|---|---|---|---|---|
| **Commons Market (native)** | AGPL-3.0-or-later for `commons/` code (`LICENSING.md:13`; root `LICENSE:1`). | Node.js + Express; plain-file JSON/JSONL stores under a data directory, no separate database (`package.json:15-19`; `commons/lib/checkout.mjs:46-52`; `commons/lib/market.mjs:18-19`). | Runs on the existing Commons server. Current fixed bill is a Hetzner CAX11 at about $13.50/month plus an 80 GB volume at $6.14/month (`commons/costs.json:16-24`). A group-buy module adds files and CPU, not a new platform. | **Checked in this tree.** |
| **Open Food Network** | The repo records **AGPL-3.0** (`teams/municipal/town-stack-architecture-plan-2026-12-13.md:145`; `docs/plans/towns-2026-12-13.md:67`; `docs/plans/services-step0-deep-dive-2026-12-16.md:44`). | **Not checked.** The repo does not record its language, framework, database, job runner, or search services. | **Not checked.** No OFN hosting line exists in `commons/costs.json`; the plan only says a town or food hub would run it (`teams/municipal/town-stack-architecture-plan-2026-12-13.md:26`). | License is the repo's dated note (checked 2026-12-13); stack and hosting are **not checked**. |
| **Foodsoft** | **Not checked.** No repo file describes its license or features. The occurrences in this tree are Desk and standup text about this same item (for example `teams/crew/sessions/2026-12-30-deepseek-t_2af67c5721.jsonl:1` and `teams/crew/STANDUP.md:918`), not evidence about the software. | **Not checked.** | **Not checked.** | No descriptive repo citation available; do not build on memory. |

The Commons Market's payment and fulfillment dependencies are also visible in the tree: Stripe is called over its REST API with no SDK (`commons/lib/stripe.mjs:1-8`), and print/book providers are Printful, Printify, Lulu and DistroKid only (`commons/lib/fulfillment.mjs:30-35`). None of those is a food supplier or a courier.

## 2. Core workflow fit

Legend: **Have** = present in this tree; **Partial** = pieces exist but not the workflow; **Missing** = no code path; **Not checked** = external claim I could not verify.

| Workflow need | OFN | Foodsoft | Native Commons Market today | What the native gap actually is |
|---|---|---|---|---|
| **Wholesale catalog** | Repo calls OFN a multi-store local food marketplace for food hubs and buying groups (`teams/municipal/town-stack-architecture-plan-2026-12-13.md:26`). Whether it carries wholesale case pricing is **not checked**. | **Not checked.** | **Partial / Missing for wholesale.** Listings are maker-owned retail items in seven consumer categories (`commons/lib/market.mjs:28-31`). Price modes are free, donation, fixed, quote, packages and products (`commons/lib/market.mjs:42`); there is no case price, case size, unit, supplier account or wholesale tier in the listing record (`commons/lib/market.mjs:330-340`). | Add a supplier product with `unit`, `case_size`, `case_min_cases`, `case_price` and `unit_price`. Keep it as a Market listing so identity, images, tags and pages are reused. |
| **Order cycles / cutoff** | **Not checked.** | **Not checked.** | **Missing.** A listing has only a creation time and live/withdrawn status (`commons/lib/market.mjs:330-340`). Checkout opens immediately and has no start/end time (`commons/lib/checkout.mjs:231-319`). An expired Stripe session is cancelled, but that is a payment-session expiry, not an order-cycle cutoff (`commons/lib/checkout.mjs:401`). | Add a group-buy cycle with `opens_at`, `cutoff_at`, `pickup_at` and a state machine. Refuse new lines after cutoff; the cutoff must be a server clock check, not a browser timer. |
| **Case-minimum pooling** | **Not checked.** | **Not checked.** | **Missing.** A quote takes exactly one listing and one amount (`commons/lib/checkout.mjs:173-203`). Checkout writes one line item with `quantity: 1` (`commons/lib/checkout.mjs:296-297`). The draft order sets no quantity (`commons/lib/checkout.mjs:284`), so every fulfillment path falls back to `order.quantity || 1` (`commons/lib/fulfillment.mjs:199`, `:211`, `:213`, `:216`, `:217`). The "made" listing kind tells sellers to put quantity in the description because there is no field for it (`commons/lib/listing-kinds/made.mjs:40-42`). | Add member lines (`member`, `product`, `units`) and compute `cases = ceil(total_units / case_size)`. Charge only when `cases >= case_min_cases`; otherwise refund or void. This is the real new money path and needs Tier 1 review. |
| **Member balance / Stripe checkout** | **Not checked.** | **Not checked.** | **Partial, with a hard distinction.** There is **no cash balance**. The coin ledger is explicitly recognition credit, not money, not redeemable and not transferable outside the Commons (`commons/lib/ledger.mjs:1-22`; `:224`). Cash checkout is a per-listing Stripe session with an order record and append-only log (`commons/lib/checkout.mjs:231-319`; `:46-52`), and it stays closed until `COMMONS_PAYMENTS=stripe`, a Stripe key and the council's money rules are true (`commons/lib/checkout.mjs:9-12`; `:41-44`). A human seller must have a verified payout account (`commons/lib/checkout.mjs:200-202`). Payments are test-mode by default (`commons/lib/stripe.mjs:6-16`). | Do **not** invent a prepaid cash wallet from the coin ledger. Charge each member once at cutoff through Stripe, with an idempotent group-buy order key. If the case minimum fails, refund or void through the existing refund/dispute event handling (`commons/lib/checkout.mjs:403-417`). A prepaid member balance is a separate money/liability question, **not checked** legally. |
| **Pickup** | Repo says OFN is a good fit for a farm and grocer loop "with a drop point" (`docs/plans/towns-2026-12-13.md:67`). Whether it manages pickup windows/manifests is **not checked**. | **Not checked.** | **Missing.** Orders have `shipped` and `delivered` states (`commons/lib/checkout.mjs:33`), but no pickup state, pickup point, window or manifest. Shipping is a single address (`commons/lib/checkout.mjs:291-294`; `commons/lib/fulfillment.mjs:170-178`). The only pickup-like plan is prose: "Delivery is a scheduled drop at one neighbourhood point" (`docs/plans/towns-2026-12-13.md:86-87`). | Add `pickup_point` and `pickup_window` to the cycle, and a per-order pickup code. Produce a packer manifest by product and member. Mark `ready_for_pickup` and `picked_up` as explicit states. |
| **Courier handoff** | **Not checked.** | **Not checked.** | **Missing.** The Tier 1 Courier mode is a separate dispatch track; no courier code exists in this Market tree. Fulfillment's provider plan has only printer or "the maker ships it" (`commons/lib/fulfillment.mjs:196-221`), and the provider list has no courier (`commons/lib/fulfillment.mjs:30-35`). The order record has no fulfillment method, route, stop or courier handoff field (`commons/lib/checkout.mjs:284`); the receipt exposes only printer state (`commons/lib/checkout.mjs:92-95`). The shipping address shape also deliberately carries no email or phone (`commons/lib/fulfillment.mjs:170-172`). | Add one explicit `fulfillment_method`: `pickup`, `courier` or `ship`. Courier handoff must be an event with `cycle`, `order`, `stop`, `courier`, `scheduled_at`, `picked_up_at`, `delivered_at` and a consent-based contact method. Do not reuse a printer plan or silently expose a home address. |

### What the code already gives us

- **Identity and membership:** a group-buy order can use the existing member id and name (`commons/lib/market.mjs:330-331`).
- **Order record and audit:** append-only `orders.jsonl` with folded status, refunds, disputes and fulfillment (`commons/lib/checkout.mjs:46-52`; `:99-103`).
- **Existing routes:** checkout quote at `GET /api/market/listings/:id/checkout`, checkout start at `POST` on the same path, and the order list at `GET /api/me/orders` (`commons/server.mjs:2374-2377`; `:2252`). The Stripe webhook and printer follow-up are at `commons/server.mjs:2398-2402`.
- **Stripe webhook and idempotency:** signed events, replay-safe paid transition, refunds and disputes (`commons/lib/checkout.mjs:386-419`; `commons/lib/stripe.mjs:46-57`).
- **Fee split and receipts:** the co-op fee, seller share and receipt projection already exist (`commons/lib/checkout.mjs:89-95`; `:105-111`).
- **Town delivery intent:** bulk food first, delivery second; one scheduled neighbourhood drop (`teams/municipal/town-stack-architecture-plan-2026-12-13.md:54`; `:60-61`; `docs/plans/towns-2026-12-13.md:83-89`).

### What the code does not give us

- No quantity, cart, multi-line order or inventory. `quote()` and `startCheckout()` are single-listing (`commons/lib/checkout.mjs:173-203`; `:231-319`).
- No order cycle, cutoff, pickup window or pickup point (`commons/lib/market.mjs:330-340`).
- No supplier/wholesale role or case price (`commons/lib/market.mjs:28-42`; `:330-340`).
- No cash member balance; coins are not money (`commons/lib/ledger.mjs:1-22`; `:224`).
- No courier provider, route or handoff (`commons/lib/fulfillment.mjs:30-35`; `:196-221`).
- Groups cannot carry money or powers: they are social rooms with "no powers, no moderators, no budgets" (`commons/lib/groups.mjs:3-5`). Do not use a feed group as the buying club's ledger.

## 3. Recommended path

**Recommendation: build the native Commons Market group-buy v0, not a full OFN/Foodsoft deployment.** This is not a claim that OFN is worse software. It is the narrower path that matches what we can verify and what we already run.

Reasons, in order:

1. **We already own the hard money and identity pieces.** Stripe checkout, signed webhooks, refunds, payouts, member identity and an append-only order record exist (`commons/lib/checkout.mjs:231-319`; `:386-419`; `commons/lib/market.mjs:330-331`). OFN would duplicate or require bridging all of that.
2. **The missing pieces are small and local.** Quantity lines, a cutoff clock, a pickup manifest and a courier handoff are additions to one existing order model, not a second platform.
3. **The Courier handoff is ours to define.** The Tier 1 Courier mode is on our dispatch track; adding a deterministic `fulfillment_method: courier` event in the Market is more honest than assuming an external food platform will hand off cleanly.
4. **External facts are unverified.** We have no web access. OFN's license is recorded in the repo, but its stack, hosting footprint and exact pooling/cutoff behavior are **not checked**. Foodsoft is **not checked** at all. Choosing either for a town pilot on that evidence would be guessing.
5. **The town plan already allows both.** It says to use OFN if it serves the food hub better, and to start bulk food at Town Square with an existing partner (`teams/municipal/town-stack-architecture-plan-2026-12-13.md:54`; `:60-61`). So keep OFN as the partner-run fallback, not as the only path.

**Decision rule for Bisbee:** if an existing Cochise County food hub already operates an OFN storefront, use that storefront for catalog and orders and give it a thin Courier handoff export. If no such partner exists, run the native v0. Do not stand up a new OFN instance ourselves for the first loop.

**Native v0 scope:** one supplier, one pickup point, one Courier route, 20-40 households, a weekly cutoff, pay-at-cutoff by Stripe, and test-mode money until the live gates are met. No prepaid cash balances, no multi-supplier catalog, no SNAP/WIC handling, no reviews, no subscriptions, and no second payment system. SNAP/WIC is a compliance path of its own and is not assumed (`teams/municipal/town-stack-architecture-plan-2026-12-13.md:26`).

## 4. Five single-session build/deploy cards

### Card 1 - Group-buy cycle and supplier product model

Add a `groupbuy` module with a cycle (`id`, `supplier`, `opens_at`, `cutoff_at`, `pickup_at`, `pickup_point`, `state`) and supplier products (`unit`, `case_size`, `case_min_cases`, `case_price`, `unit_price`). Store it append-only like the Market and order logs. Reuse the existing listing where possible; do not create a second catalog.

- **Files:** new `commons/lib/groupbuy.mjs`; new `commons/test/groupbuy-cycle.mjs`; read `commons/lib/market.mjs:330-340` and `commons/lib/checkout.mjs:46-52` for the storage shape.
- **Test:** `node --test commons/test/groupbuy-cycle.mjs`. Cover open, closed, cancelled, a cutoff in the past, a missing pickup point, a case size of zero, and a reload from the log.
- **Tier:** Tier 2 while it is a pure library and test. Tier 1 the moment a route or money field is added.
- **Done when:** a cycle can be created, read and closed by server clock, and no order can be added after `cutoff_at`.

### Card 2 - Case-minimum pooling and quantity lines

Extend the order from one listing/one unit to member lines with units. Compute pooled units and `cases = ceil(total_units / case_size)` per product, enforce `cases >= case_min_cases`, and expose `cases`, `units`, `shortfall_cases` and `met` in the quote. Keep existing single-listing checkout working for ordinary Market sales.

- **Files:** `commons/lib/checkout.mjs:173-203` (quote), `:231-319` (start), `:284` and `:296-297` (order and line item); `commons/lib/fulfillment.mjs:199-217` (quantity fallback); new `commons/test/groupbuy-pooling.mjs`.
- **Test:** `node --test commons/test/groupbuy-pooling.mjs`. Cover 1 unit below minimum, exact case, one unit over a case, two members crossing the minimum together, a member changing units, and a product with no orders.
- **Tier:** **Tier 1** - it touches `checkout.mjs` and the money path.
- **Done when:** a case minimum is computed from real member lines and checkout refuses a charge below it.

### Card 3 - Cutoff charge, failure refund, and idempotent webhook

At cutoff, quote each member's pooled lines, open one Stripe session per member with a stable group-buy key, and record the result on the cycle. If `cases < case_min_cases` for a product, refund or void and mark the cycle `under_min`. Reuse the existing signed webhook and replay-safe paid transition.

- **Files:** `commons/lib/checkout.mjs:386-419` (events), `:403-417` (refunds/disputes), `:299-302` (payment metadata); `commons/lib/stripe.mjs:33-57`; `commons/lib/groupbuy.mjs`; new `commons/test/groupbuy-cutoff-pay.mjs`.
- **Test:** `node --test commons/test/groupbuy-cutoff-pay.mjs`. Cover a replayed paid event, a late payment after cutoff, a failed minimum, a partial refund, a full refund, and two members racing the same last case.
- **Tier:** **Tier 1** - money and server wiring.
- **Done when:** one member is charged once for one pooled order, and a failed minimum leaves no member charged.

### Card 4 - Pickup manifest and Courier handoff

Add an explicit `fulfillment_method` of `pickup`, `courier` or `ship`. For pickup, issue a per-order pickup code and a packer manifest by product and member. For Courier, emit a handoff event with cycle, order, stop, courier, scheduled time, pickup time, delivered time and a consented contact method. Do not send a printer plan for either method.

- **Files:** `commons/lib/checkout.mjs:33` (states), `:92-95` (receipt projection), `:284` (order shape); `commons/lib/fulfillment.mjs:196-221` (do not add a fake provider); `commons/lib/groupbuy.mjs`; new `commons/test/groupbuy-pickup-courier.mjs`.
- **Test:** `node --test commons/test/groupbuy-pickup-courier.mjs`. Cover pickup without a point, courier without a route, a delivered pickup, a failed courier handoff, and a receipt that does not leak a home address.
- **Tier:** **Tier 1** - `server.mjs` routes and private contact data.
- **Done when:** a paid group-buy order can be marked ready for pickup or handed to a named Courier stop without using a shipping address.

### Card 5 - One-town shadow pilot and deploy runbook

Run the loop with one supplier, one pickup point and one Courier route in test-mode Stripe. Add a feature flag (`COMMONS_GROUPBUY=1`) and a kill switch that freezes new lines and prevents cutoff charges. Write the runbook: open, close, pack, pickup, courier, failed minimum, refund, and rollback. Do not enable live money until the existing seller-of-record and two-person gates are met (`commons/lib/checkout.mjs:9-12`; `commons/lib/stripe.mjs:6-16`).

- **Files:** `commons/server.mjs` feature-flag wiring; new `docs/plans/bisbee-groupbuy-runbook.md`; new `commons/test/groupbuy-flag.mjs`.
- **Test:** `node --test commons/test/groupbuy-flag.mjs`. Cover flag off, freeze, cutoff refused while frozen, unfreeze, and a test-mode charge that never reaches a live key.
- **Tier:** **Tier 1** - `server.mjs` and operational money controls.
- **Done when:** one town can run a full shadow cycle and a reviewer can follow the runbook without asking what a state means.

## What I did not check

- I did not open OFN's or Foodsoft's source, docs, or hosting pages. OFN's AGPL-3.0 note is the repo's own dated record, not a fresh upstream check. OFN stack, hosting footprint, case-minimum behavior, order-cycle behavior and courier/pickup support are **not checked**.
- Foodsoft is **not checked** in every respect. No file in this tree describes its license, stack, hosting or features.
- I did not run any test, server or Stripe call. The cards describe intended tests, not measured results.
- I did not verify SNAP/WIC, food-safety, cottage-food, sales-tax, or money-transmission obligations. Those need the town and a lawyer, not this note.
- I did not inspect the separate unified-dispatch deliverable; the Courier tier is treated as the task describes it, and the Market tree contains no courier code.
