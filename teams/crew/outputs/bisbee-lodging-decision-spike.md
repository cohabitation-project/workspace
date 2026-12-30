# Bisbee Prerequisite 2: short-term lodging decision spike

Desk item t_47aaea1874. Scope: Airbnb-style stays for Bisbee B&Bs, casitas and rooms. Compares the native Commons Market path, self-hosted QloApps, and a JS/TS booking library.

**Method and limits.** Written from repo files only. No web access. Every fact about QloApps, any JS/TS project, Arizona law, Bisbee rules or Stripe account state that the repo does not show is marked **not checked**. Repo citations are `file:line`.

## Bottom line

1. **Recommend the native Commons Market path** (the six cards in `teams/crew/outputs/town-lodging-gap.md:39-87`). QloApps is not recommended for Phase 1.
2. The Market shell is needed under every option: listing, checkout, host payout, tax line, town share, cancellation. `town-lodging-gap.md:9-20` shows none of it exists for lodging today, and QloApps would not supply it. It would only replace the room-and-nights engine.
3. The only open choice is the **availability engine**. Geoffrey's rule is partner first, then ready open source, and build our own only when neither exists (`docs/plans/towns-2026-12-13.md:37-43`). So Phase 1 starts with a one-session gate (step 1 below) that tries to name a JS/TS base. If none passes the contract test, a minimal native date-range lock is the fallback. That fallback departs from `town-lodging-gap.md:43` ("do not write a new booking engine"), so **it needs Geoffrey's yes**.
4. Nothing here removes the external blockers. Town, lawyer and payment-approval answers are listed in section 3 and are all **not checked**.

## 0. What the repo already decided, and where it is thin

- Geoffrey's decision is an open-source Airbnb-style base, **not QloApps and not RollinHost** (`docs/plans/services-step0-deep-dive-2026-12-16.md:46`; `docs/plans/towns-2026-12-13.md:42`). `town-lodging-gap.md:5` repeats it.
- The deciding research file, `claude/RESEARCH-airbnb-clone-base-2026-12-18.md`, is **not in this tree**. `town-lodging-gap.md:5` says the same. The base's name, version and licence are therefore **not checked**.
- The Dec 16 plan had listed QloApps as "hotel and lodging booking engine ... PHP", OSL-3.0 core and AFL-3.0 modules (`docs/plans/services-step0-deep-dive-2026-12-16.md:39`). Those figures, and the "about 14k GitHub stars, actively maintained" claim on that line, come from that plan and are **not checked** here.
- The same plan flagged a fit risk: Cocorico is "a research card if QloApps doesn't fit multi-host rentals" (`docs/plans/services-step0-deep-dive-2026-12-16.md:40`). Bisbee is many small hosts, so that risk is relevant.
- The gap file records no single-room-per-host QloApps test, and neither does any other repo file I read. Whether QloApps fits multi-host rentals is **not checked**.

## 1. Side-by-side comparison

| Dimension | A. Native Commons Market lodging | B. Self-hosted QloApps | C. JS/TS booking library or app |
|---|---|---|---|
| **What it is** | New lodging kind and booking logic inside the Commons Node app, following the gap file's six cards (`town-lodging-gap.md:39-87`). | Separate PHP/MySQL hotel booking engine, OSL-3.0 core and paid add-ons per the Dec 16 plan (`services-step0-deep-dive-2026-12-16.md:39`). Details **not checked**. | No JS/TS candidate is named anywhere I read. The chosen base is unnamed (`town-lodging-gap.md:5`). Candidates **not checked**. |
| **Repo evidence it fits** | The Market already has listings, a Stripe client, checkout quotes, orders and Connect payout gating (`town-lodging-gap.md:11-14`, `:19-20`). | The repo's own decision says it is hotel software and not the chosen path (`services-step0-deep-dive-2026-12-16.md:46`). | The repo is Node 22 ESM on Express (`Dockerfile:1`; `package.json:5`, `:15-22`), so a library can be imported in-process. |
| **Missing pieces to close** | Calendar, nightly price, house rules, permit field, tax line, lodging cancellation and refund, town share (`town-lodging-gap.md:11-20`). | Same Commons-side pieces, plus a bridge between the two systems (see "Integration"). | Same as A, plus pinning and a contract test (`town-lodging-gap.md:41-47`). |
| **Calendar and double-booking** | Must be built or borrowed: `bookings.mjs` is a Great Hall single-time schedule (`commons/lib/bookings.mjs:1-4`, `:25-35`). Small, well-bounded work, tested in card 4. | Built-in room availability expected. **Not checked.** | Depends on the library. **Not checked.** |
| **Hosting** | No new runtime. Commons is one Node app (`Dockerfile:1`; `commons/DEPLOY.md:3`). | A second runtime, PHP and MySQL. The repo has neither: the only image is `node:22-slim` (`Dockerfile:1`) and `package.json:15-22` has no PHP or DB dependency. Server sizing, backups, patching and upgrade path are **not checked**. | Possibly the same runtime as A. Database needs **not checked**. |
| **Licence** | Our code is AGPL-3.0-or-later (`LICENSING.md:13`). A native module adds no new licence. | OSL-3.0 core and AFL-3.0 modules per the plan (`services-step0-deep-dive-2026-12-16.md:39`). Terms of the paid add-ons, whether OSL-3.0 can sit beside our AGPL code, and what OSL's network-use clause requires are **not checked: lawyer**. | **Not checked** until a project is named. A copyleft licence could interact with AGPL. |
| **Cost** | Build time only. | Paid add-ons are mentioned by the task brief. Which add-ons, and at what price, are **not checked**. | **Not checked.** |
| **Auth and identity** | Reuses the Commons signed-session cookie (`commons/lib/auth.mjs:5`, `:41`) and Google/GitHub sign-in (`commons/lib/oauth.mjs:1-12`). | See the SSO note below. A separate guest and host login unless a bridge is built. | In-process, so it reuses the Commons session. |
| **Stripe and host payouts** | Reuses Connect Express accounts, destination charges, application fee and signed events (`commons/lib/checkout.mjs:144-170`, `:288-318`; `commons/lib/stripe.mjs:46-57`). Live money is gated (`commons/lib/stripe.mjs:6-9`; `commons/lib/checkout.mjs:9-12`). | Its own payment layer. Whether it supports Stripe Connect split payouts to many hosts is **not checked**. Running a second payment system breaks `town-lodging-gap.md:37` ("do not make a second payment system"). | Reuses the Commons Stripe path if wrapped as in A. |
| **Tax and permit** | Own tax line in the Stripe call, plus a permit field. Both missing today (`town-lodging-gap.md:17-18`). | Built-in tax features **not checked**. Arizona/Bisbee rules still must be supplied by the town and a lawyer. | Same as A. |
| **Town share** | Added to the order record (`town-lodging-gap.md:20`; `commons/lib/checkout.mjs:89-95`). | A split between host, platform and town fund across two systems is **not checked**. | Same as A. |
| **Integration** | Direct. | A listing page and a checkout hand-off, or an embedded iframe or redirect. The plan wants "a page and listing in the Market" paid "through our checkout" (`services-step0-deep-dive-2026-12-16.md:48-50`). Two systems means two sources of truth for availability and refunds. | Direct if it is a library. Heavier if it is a standalone app. |
| **Main risk** | We own a small booking engine and its edge cases (overlaps, timezones, refunds). | Dual stack, dual login, duplicated money logic, hotel-shaped model for single-room hosts, and a decision the repo already reversed. | The repo has no candidate. Maintenance and licence are unverified. |
| **Fit with the repo's decision** | Consistent with the shell. Consistent with the engine only if step 1 finds nothing usable. | Contradicts the Dec 18-19 decision. | The closest to Geoffrey's stated rule. |

### Integration notes on SSO

- **Commons SSO as a provider for a third-party app is not in the repo.** Commons is a *consumer* of Google and GitHub sign-in (`commons/lib/oauth.mjs:1-12`). Its one OAuth 2.1 server serves agent connectors, and new redirect registrations are limited to agent apps' own hosts or localhost (`commons/lib/agentconnect.mjs:8-9`, `:19-20`). A QloApps login against Commons would need a new identity-provider surface or a plugin written for it. Whether QloApps supports external auth at all is **not checked**.
- The Commons session cookie is `SameSite=Strict` and scoped to Commons (`commons/lib/auth.mjs:41`). A separate host or subdomain would not share it without new work.

## 2. Native path in outline (what option A costs)

All of this is from `town-lodging-gap.md`. Its table lists ten gaps (`town-lodging-gap.md:11-20`): four Missing and six Partly there.

- **Missing (4):** calendar, house rules, permit number, tax line.
- **Partly there (6):** listing, price, payment, cancellation, host payout, town share.

Smallest first version: one town, one host, one room, one signed-in guest, consecutive nights in USD, instant booking (`town-lodging-gap.md:22-37`). Explicitly out of scope: search, reviews, messaging, many rooms, town voting (`town-lodging-gap.md:37`).

## 3. License, hosting and auth friction, and questions for the town or a lawyer

| Item | What the repo shows | Status |
|---|---|---|
| **Seller of record** | Payments stay closed until there is a legal seller of record and the council's money rules are met (`commons/lib/checkout.mjs:9-12`). Anomaly 01 LLC is the seller of record, and the co-op is not yet formed (`docs/plans/services-step0-deep-dive-2026-12-16.md:167`). | Whether the LLC can legally take lodging payments: **not checked: lawyer**. |
| **Live-money approval** | A live Stripe key is refused unless two named people approve it (`commons/lib/stripe.mjs:6-9`, `:13`). | Names and sign-off: **not checked**. |
| **Host payouts** | Hosts need a verified Stripe Express account before payment (`commons/lib/checkout.mjs:144-170`). Gap file: payout status is **not checked** (`town-lodging-gap.md:19`). | Bisbee hosts' willingness and ability to onboard: **not checked**. Stripe fees, payout timing and holds for lodging: **not checked**. |
| **Arizona transaction privilege tax (TPT) on lodging** | The repo has no tax line (`town-lodging-gap.md:18`; `commons/lib/checkout.mjs:289-303`). | Whether short-term lodging is taxable, state and city rates, who registers and collects (host, platform or marketplace facilitator), filing and remittance: **not checked: ask the town or a lawyer**. Do not hard-code a guessed rate. |
| **Bisbee / Cochise County lodging tax or permit** | The gap file lists permit and tax as open questions (`town-lodging-gap.md:17-18`). | Any local lodging tax, short-term-rental licence or permit, its format and who holds it: **not checked: ask the town or a lawyer**. |
| **Zoning, insurance, fire and safety rules** | `docs/plans/services-step0-deep-dive-2026-12-16.md:166` asks for "permits, tax collection, house rules, insurance guidance" for anything handed to a city. | All **not checked**. |
| **Platform fee and town share** | The split is a three-way pattern (platform, local fund, development fund) and the percentages are a member vote (`services-step0-deep-dive-2026-12-16.md:157-164`). | Approved percentages: **not checked**. |
| **Licence compatibility** | Our code is AGPL-3.0-or-later (`LICENSING.md:13`). | QloApps OSL-3.0/AFL-3.0 and any JS/TS base licence: **not checked: lawyer**. |
| **Commons SSO for outside apps** | Not present (see section 1). | A design is needed only for option B. |
| **Hosting** | Commons is one Node service (`commons/DEPLOY.md:3`; `Dockerfile:1`). | PHP/MySQL hosting for option B: **not checked**. |
| **First town, host and room** | The gap file says they "must be named" and are **not checked** (`town-lodging-gap.md:89`). | Still not named. Bisbee has not agreed to anything. The town brief says a yes starts a conversation, not a contract (`teams/crew/outputs/bisbee-town-brief.md:51`). |

## 4. Recommendation

**Build natively on the Commons Market.** Reasons:

1. **The Market shell dominates the work.** Of the ten gaps, nine are Market-side (listing, price, payment, cancellation, rules, permit, tax, payout, town share). Only the calendar is plainly about an engine (`town-lodging-gap.md:11-20`). QloApps would, on the repo's evidence, leave most of those nine open (its own payment, tax and payout features are **not checked**) and add a second stack.
2. **One payment system.** The Stripe and Connect path and its live-money gates already exist (`commons/lib/checkout.mjs:9-12`; `commons/lib/stripe.mjs:6-9`). `town-lodging-gap.md:37` rules out a second one.
3. **No new runtime or login.** Commons is Node-only (`Dockerfile:1`) with its own sessions (`commons/lib/auth.mjs:5`). QloApps needs PHP, MySQL and a login bridge, and the repo has no SSO provider for it (section 1).
4. **The repo already decided against QloApps.** Reversing needs a stated reason from Geoffrey. This spike found no repo evidence of one. The only evidence against QloApps is a fit concern (`services-step0-deep-dive-2026-12-16.md:40`) and unverified cost and licence points.
5. **What would change this answer** (all **not checked**): a JS/TS base that passes the contract test, which would shrink option A's engine work. Or evidence that QloApps handles many single-room hosts and Stripe Connect splits, with a lawyer's yes on licence. Or a partner platform that already carries Bisbee's lodging tax (Geoffrey's "partner first" rule, `towns-2026-12-13.md:37-41`).

**Decision needed from Geoffrey:** if the Dec 18 research file cannot be found or names no usable JS/TS base, approve a minimal native date-range lock as the Phase 1 engine. Otherwise the gap file's "no new engine" rule blocks card 4.

## 5. Phase 1 build order

Phase 1 = the software part, in Stripe **test mode**, for one room. It maps to the six cards in `town-lodging-gap.md:39-87`. Real money, a real host and any Arizona/Bisbee tax or permit setting stay out until section 3 is answered. Run `node --test` on the named file after each step, and keep the existing checkout tests green.

1. **Engine gate (one session).** Locate `claude/RESEARCH-airbnb-clone-base-2026-12-18.md` (not in this tree) or ask Geoffrey for the base. Write `docs/plans/town-lodging-base.md` recording the project, version, licence and how to run it, or "none found". Add `commons/lib/lodging-base.mjs` and `commons/test/lodging-base-contract.mjs`: create one room, quote two nights, hold them, refuse an overlap, release the hold. If no base passes, with Geoffrey's yes implement the same four calls natively as a date-range lock in that module. *(Card 1, `town-lodging-gap.md:41-47`.)*
2. **Lodging listing kind.** Add a lodging kind in `commons/lib/market.mjs` (kinds are at `:234-245`). Create `commons/lib/lodging.mjs` and `commons/lib/lodging-pages.mjs`. Store title, photos, place, nightly price, house rules, one cancellation policy and an optional permit number. Host-only edit. Refuse publishing for payment while the host payout is unverified. Test: `commons/test/lodging-listing.mjs`. *(Card 2, `town-lodging-gap.md:49-55`.)*
3. **Whole-stay quote.** Arrival and departure give nights times nightly price, plus separately named fees, plus a tax line **only from a town-approved setting**. Record host amount and each fee share in cents. Refuse checkout if a required legal setting is absent. The page quote and the payment quote must match. Test: `commons/test/lodging-quote.mjs`. *(Card 3, `town-lodging-gap.md:57-63`.)*
4. **Test payment without double-booking.** Hold the nights before opening Stripe. Require guest acceptance of the rules and cancellation policy. Re-check the quote at payment. A signed paid event firms the booking. A failed or expired payment releases the hold. A repeated event is ignored. Reuse `commons/lib/stripe.mjs`. Test: `commons/test/lodging-payment.mjs`. *(Card 4, `town-lodging-gap.md:65-71`.)*
5. **Cancel, refund, reopen.** Guest cancels. Refund only what the stored policy allows, and never show a refund as complete before Stripe confirms. Reopen nights only on real cancellation. Correct host and fee shares. Test: `commons/test/lodging-cancellation.mjs`. *(Card 5, `town-lodging-gap.md:73-79`.)*
6. **End-to-end proof and launch lock.** Finish the room, result, guest booking and host sale pages. Add `commons/public/lodging.js` and `commons/test/lodging-booking.mjs`. Write `docs/plans/town-lodging-go-live.md` listing: approved engine, town and lawyer answers, member-approved shares, a verified host, and the live-money approvals. Test: `node --test commons/test/lodging-booking.mjs commons/test/checkout.mjs commons/test/stripe-checkout.mjs`. *(Card 6, `town-lodging-gap.md:81-87`.)*

**Gate before any real booking** (`town-lodging-gap.md:89`): a named Bisbee host and room, Arizona/Bisbee tax and permit answers from the town or a lawyer, member-approved fee shares, and the two-person live-payment approval (`commons/lib/stripe.mjs:6-9`). All **not checked**.

**Not in Phase 1:** search, reviews, messaging, many rooms, voting, and any QloApps deployment.

## 6. Not checked, in one list

- The Dec 18 research file and the base it picked.
- QloApps: current version, licence terms for paid add-ons, multi-host and Stripe Connect support, external auth, tax features, hosting needs, and OSL-3.0 versus AGPL compatibility.
- Any JS/TS lodging library: name, licence, maintenance, features.
- Arizona TPT on lodging, Bisbee or Cochise County lodging tax and permits, zoning, insurance, safety rules.
- Stripe account state, fees and payout timing for lodging.
- Approved fee split, named approvers, and the first Bisbee host and room.
- Whether Bisbee wants to proceed at all (`teams/crew/outputs/bisbee-town-brief.md:51`).
