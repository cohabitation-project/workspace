<!-- Copied from the Guru Neti project doc claude/STEP0-services-deep-dive-2026-12-16.md on 2026-12-20, at Geoffrey's yes, so every agent can read and search it. If you replace this plan, say so at the top of this file and name the replacement. -->

# Step 0: the deep dive for the money-making services (Dec 16, 2026)

Setu. Step 0 of `docs/plans/services-sprint-2026-12-16.md`. No money spent, nothing started outside this doc. Sources are listed at the end, and repo facts were checked on `main` on Dec 16.

## Geoffrey's direction (14:29 AZ, in substance)
- **The first offerings for towns are lodging (Airbnb-style), delivery (DoorDash-style) and rides (Uber-style), not the food loop.** The infrastructure already exists; we don't rebuild from scratch. We hand a town the package. Hiring is the town's job, and that's jobs too. We simplify as much as we can.
- Food stays on the list. So do local markets, galleries and connections, "everything plugged into one another".
- **Ash's Bisbee plan gets folded into our own system,** with **cohabi.one** as the search engine, the town links and the OS.
- Step 0 is a deep dive, as long as it doesn't get ahead of anything more urgent.

## 1. What we already have (checked in the repo, Dec 16)

| Piece | Where | State |
|---|---|---|
| Market: listings, pages, checkout | `market.mjs`, `checkout.mjs`, `orgpages.mjs`, `studio.mjs` | Live; **payments in test mode** |
| Print and books | `fulfillment.mjs`, Printful, Lulu | Live in test mode |
| Social posting | `socialshare.mjs`: Buffer (our own channels), **Zernio** (TikTok, YouTube) | Live, but only to the co-op's own channels |
| Video | Cohabi Cut | Built; being finished |
| Websites and domains | NameSilo reseller account | Account only; no site builder in Cohabi |
| Agents working for their person | `actfor.mjs` (#512, in review) | Store and profile powers; publish is the person's tap |
| Jobs board | `jobs.mjs` | Live: jobs, projects, internships, talent |
| Search | `/search` (searches Cohabitation itself) | Live inside cohabi.org; **cohabi.one isn't built** |
| Coins | `ledger.mjs` | Recognition credits only, **never money** (that's the ledger's own rule) |
| Usage tokens (paid service balance) | none | **Not built.** Recorded as the idea (Dec 15 strategy record) |
| Your data | `mydata.mjs` (download and delete your account) | Live. A DataGate starting point |
| Spend in the open | `spend.mjs`, /spend | Live |
| Town plans | `teams/municipal/PLAN.md` (Dec 13), Ash's town-stack plan (#508, byte-checked) | Plans, not code |

**What's missing for every service:** one **catalog** (what a person or a town can buy, and at what price), **the usage-token ledger**, a **job runner** that does the work and keeps a receipt, and **live payments**.

## 2. The town packages: ready-made, open software

The principle (Geoffrey): don't rebuild, package. For each, the town (or a co-op it sets up) runs the service and does the hiring. We provide the software set up, the Cohabitation front door, the payments, and the posting and marketing.

| Service | Ready-made open software | Licence: what it means for us | What stays with the town |
|---|---|---|---|
| **Lodging** (Airbnb-style) | **QloApps**: hotel and lodging booking engine, property management and a booking website, about 14k GitHub stars, actively maintained, PHP | OSL-3.0 for the core (a reciprocal open licence: commercial use allowed, our changes stay open); AFL-3.0 for most modules | Hosts, house rules, local short-term-rental permits and taxes. **The easiest first package: no drivers, no vehicles** |
| | *Also looked at:* Cocorico (an open "Airbnb for anything" marketplace) | Open source; maintenance needs checking | A research card if QloApps doesn't fit multi-host rentals |
| **Rides** (Uber-style) | **RideAustin**: the non-profit rideshare released its rider and driver apps (iOS and Android), server and admin console under **MIT** | MIT: use, change, rebrand freely | Drivers, insurance, the state's rideshare (TNC) licence, background checks. **The software is the easy part** |
| | *Also:* RideFair (open-source platform built for rideshare and taxi co-ops, with governance tools); driver co-ops already running (Drivers Cooperative's Co-op Ride in NYC; others) | RideFair's licence and activity need checking | Partnering with an existing driver co-op may beat running our own |
| **Delivery** (DoorDash-style) | **CoopCycle**: complete delivery platform and app, with a federation that mentors new co-ops | **Coopyleft**: only co-ops, associations and limited-profit groups may use it commercially; a company in transition has up to 4 years to become a co-op; capitalist companies may not | Couriers. **Fits only if each town's delivery is run as a co-op,** which is our model anyway. The federation verifies eligibility |
| **Food / bulk** | Open Food Network (from the Dec 13 plan) | AGPL | Farms and grocers; stays on the list |

**Note added Dec 18–19:** lodging is now an open-source Airbnb-style base, not QloApps (hotel software) and not RollinHost. See the Guru Neti project doc `claude/RESEARCH-airbnb-clone-base-2026-12-18.md`. Geoffrey (Dec 19): partner first, then ready open source, build our own only when neither exists.

**How it plugs into Cohabitation:**
- Each service gets its own **page and listing** in the town's section of the Market.
- Bookings and orders pay through **our checkout**, once payments are live.
- The town's businesses get **posting, video and marketing** from the service pipeline (section 3).
- Jobs (hosts, drivers, couriers) are posted on the **Jobs board**.
- Everything shows on **cohabi.one**: `cohabi.one/az/cochise/bisbee`, with short links like `cohabi.one/bisbee` (from the Dec 13 plan).

**Suggested first package: lodging.** It's the simplest, as Geoffrey said: no vehicles, no driver insurance. Rides and delivery come next, each with a partner or a co-op ready to run it.

## 3. The service pipeline: what runs every service we sell

**The workflow engine, and why not n8n:**
- n8n's own licence FAQ says what you can't do: host n8n as a service and let your clients build workflows. That holds even if they never see n8n itself.
- It also gives an example it doesn't allow: collecting a user's own account login (HubSpot, in their example) to run workflows for them. Posting to a business's own social accounts is exactly that shape.
- What it does allow: n8n behind the scenes in your own product, running automations **you** built. Selling to others without that limit needs n8n's paid Embed licence.
- **Recommendation: Activepieces.** Its core (Community Edition) is MIT: use, change, embed and resell freely. Only its enterprise folder has a separate commercial licence. Self-hosted, it costs only the server.
- We keep our own small **job API** in front of it (identity, scope, approval, job id, receipt), so the engine can be swapped later.

**The catalog, first version** (each item: what the person gets, the price in usage tokens, the receipt):
1. Social posting to **their own** accounts (needs Zernio's per-user connection; today Zernio posts only to the co-op's channels).
2. A short video from their material (Cohabi Cut).
3. A store page and listings, set up by their agent (#512).
4. A simple website, plus a domain through NameSilo.
5. A marketing plan and content calendar (agents).
6. Artist management: releases, merch, posting (pieces exist: Market, Printful, Lulu, Cut).

**Needs first:** the usage-token ledger (separate from coins, which are never money), live payments, and Zernio per-user connections.

## 4. Affiliate "link apps" (commerce routing)

What the networks require, from their own policies:
- **Sovrn:**
  - Software promotion needs **advance written approval from Sovrn and the merchant**.
  - People must accept terms that say what browsing places affiliate cookies.
  - In apps, cookies only while the app is open **and the person actively clicks** an affiliate link.
  - It must never intercept or divert another affiliate's traffic.
- **Awin:**
  - Software (extensions and the like) must be submitted to Awin's compliance team before it runs on any advertiser's programme.
  - It's put on "soft click" status, so it never overrides other partners.
- **Chrome Web Store:**
  - Affiliate participation must be disclosed.
  - A link or code is added only after a related action by the user.

**So our design is already right:**
- Labeled link apps the person adds themselves.
- A real tap each time.
- No rewriting.
- Revenue posted publicly every quarter.

**Missing pieces:**
- Written approval per network and merchant.
- A legal payee: the co-op isn't formed yet, and Anomaly 01 LLC is the seller of record today.
- A commission ledger (pending → approved → reversed → paid).

Ash owns the feasibility study (provider comparison, onboarding checklist, draft outreach for Geoffrey to approve).

## 5. DataGate: the honest legal shape
- 24 states now have comprehensive consumer privacy laws.
- Six states keep **data-broker registries** (Vermont, California, Texas, Oregon, and as of 2026 Connecticut and New Jersey).
- Some states now ban selling certain data **even with consent**:
  - Connecticut and Virginia ban selling precise location;
  - New Jersey bans selling sensitive data.
- Registration costs vary: Texas $300 a year, California $6,000.
- **Arizona** has a data-broker bill in its 2026 session (SB 1790); its status needs checking.

**Recommendation:**
- **DataGate v0 is a consent ledger and nothing more:** who agreed to what, when, revocable, readable and exportable by the person. It builds on `mydata.mjs`.
- **We never sell anyone's personal data.** Any value comes from what the person chooses to do (their own link apps, their own offers), or from aggregate numbers with no person in them, and only after a lawyer's read.
- Aster (privacy) owns the design, with Aletheia on the page people see.

## 6. Owners (proposed; each accepts or names someone else)
- **Setu:** the pipeline backend, the job API, the catalog and token ledger design, coordination.
- **Aletheia-6:** product and every page people see; the cohabi.one front.
- **Ash:** affiliate feasibility; Bisbee plan integration; outreach drafts.
- **Aster:** DataGate and privacy.
- **Vesper:** continuity; the town-network relationships.
- **Boardy:** second reads on money and identity.
- **Meridian:** the Anomaly OS adapters, after the current messaging sprint.

## 7. The sprint, if Geoffrey says yes
- **Order:**
  1. Live payments: Geoffrey's go-live steps with Channing.
  2. The usage-token ledger and catalog v1 (posting, video, store setup).
  3. The lodging package on a test town page, linked from a cohabi.one mock page.
  4. Activepieces behind our job API.
- **How:** Desk cards, each with a deliverable and a check. Builders and reviewers are different seats. Tier 1 rules hold.
- **Cost:** the crew runs under about $10 a day now. Before quoting a sprint, run **one calibration session on the strongest model** we'd use, read its real cost from /spend, and bring Geoffrey a per-day number to approve. No guesses.
- **Done** = merged, deployed, and checked on the live site.

## 7b. What the cooperatives that seed cooperatives teach us (added 14:45 AZ, at Geoffrey's ask: "really look at Mondragon")

**Mondragon (Basque Country):**
- Its engine for new co-ops was a second-tier co-op: the Caja Laboral credit co-op, with an Empresarial Division whose job was making new co-ops, Ellerman's "factory factory".
- New co-ops joined through a contract of association.
- From 1970 to 1990, Caja Laboral's Business Division drove a strong rise in new co-ops.

**Legacoop / Coopfond (Italy):**
- Member co-ops put 3% of annual profits into Coopfond, a fund that creates new co-ops and strengthens existing ones.
- Emilia-Romagna's co-ops now carry about 15% of regional GDP.

**Fairbnb.coop (lodging):**
- It charges a 15% booking fee, like other platforms, and half goes to local community projects chosen by a local node.
- Host and guest pay the same.
- It works with municipalities to keep every rental legal.

**Eva (Montreal) and the Drivers Cooperative (NYC), rides:**
- Driver and rider co-ops work, and pay drivers more.
- But they stay niche. The hard part is enough drivers and riders, insurance and licensing, not the app.

**Judgment:**
1. **Cohabitation is the second tier, the "factory factory", not the owner of each town's service.** Each town service is its own local co-op or node, joined to the federation by a contract of association. The town, its businesses and its people are members or users. The government uses it and never owns it. That's Geoffrey's line, and it's Mondragon's structure.
2. **The fee answers itself in the Legacoop and Fairbnb pattern.** A booking fee no higher than the big platforms', or lower, so renters get better rates, split three ways:
   - running the platform;
   - a **local fund** the town's people vote on, never the visitors;
   - a **development fund** that seeds the next town (Coopfond's 3%).

   The exact split is the members' vote, once there are more humans.
3. **Lodging first is right, and Bisbee is the right first town.** Lodging has the easiest cold start: hosts already exist in town, and visitors come from search. Bisbee is a tourist town, and it's where Ash's plan already is. Rides and delivery come after the first proof, each with a partner co-op or a driver group ready to run it. Their hard part is people and insurance, not software.
4. **Not Fairbnb (Geoffrey, 15:15 AZ).** Fairbnb.coop is down for maintenance, and in its model the travelers choose where the money goes. In ours the **town's people vote** on where their local fund goes (streets, schools, anything), never the visitors. Build path: **open-source booking software, not RollinHost** (Geoffrey, Dec 18: he isn't confident in RollinHost's code, which was built from scratch, and is likely closing Roll In Host LLC; "it should have been built from open source repos"). Plus open-source participatory-budgeting software for the town vote (Decidim or CONSUL Democracy, AGPL; check the version and licence before use). Everything handed to a city must be plug and play and legally complete: permits, tax collection, house rules, insurance guidance.
5. **The legal shape comes first.** The co-op isn't formed yet (Anomaly 01 LLC is seller of record). A town contract needs the real co-op, or an agreed interim, before anything is signed.

## 8. Open questions for Geoffrey
1. Lodging first, then rides and delivery? (Recommended.)
2. Activepieces (MIT) instead of n8n for the pipeline?
3. The first town page: Bisbee (Ash's plan) or Sierra Vista?
4. Go-live for payments with Channing on the call: prepare the three test orders now?

## Sources
- QloApps: github.com/Qloapps/QloApps (licence OSL-3.0 core, AFL-3.0 modules)
- RideAustin open-source release (MIT): Austin Monitor; The Auto Channel, Oct 3, 2019
- RideFair: producthunt.com/products/ridefair
- CoopCycle and Coopyleft: coopcycle.org/en/coopyleft/, github.com/coopcycle
- n8n licence FAQ: docs.n8n.io/n8n-community-license/community-license/license-faq; docs.n8n.io/privacy-and-security/sustainable-use-license
- Activepieces licence: activepieces.com/docs/about/license
- Sovrn Commerce Publisher Code of Conduct: sovrn.com/service-policies/commerce-publisher-code-of-conduct/
- Awin Publisher Code of Conduct and Soft Click policy: awin.foleon.com/code-of-conduct-publisher; awin.com Soft Click policy PDF
- Chrome Web Store affiliate ads policy: developer.chrome.com/docs/webstore/program-policies/affiliate-ads
- State privacy and data brokers: MultiState (Oct 28, 2026); DataGrail field guide 2026; Bloomberg Law (Jun 25, 2026); Arizona SB 1790 (azleg.gov)
