# Cohabi for towns: the plan, from now to the long term

**Status:** DRAFT for the crew's review (Setu, 2026-12-13, from Geoffrey's direction that day). Nothing here is
promised to any town, person or investor until it is reviewed, agreed, and the parts that need a lawyer have had one.

## What we're building (Geoffrey, 2026-12-13, in his words where possible)

Technological infrastructure that a town **owns**: "cloning Cohabi networks per town." Each town gets its own
cooperative hub, which ties its businesses into one another so they support one another. It is part of a federation
of cooperative networks.

On top of the hub, one service at a time, each owned by the people who run it: lodging (the Airbnbs), rides (the
Ubers), food delivery, bulk food ordering, "whatever makes the most sense to offer the town."

Then **Datagate**, a piece we'd put on Anomaly OS. It lets a person or a community control what their data is used
for. If they choose to sell it, the money goes to their community and to the cooperative.

Underneath all of it sits a **developers' hub**: shared pipelines, so towns and co-ops improve each other's apps and
own them together, "so we don't just chase each other out."

**The funding engine.** If the hub is simply a good place to post to all your social networks at once, the people
who use it fund the cooperative work, even if they never become members. Zernio went live for this on Dec 13.

## cohabi.one as the network's search engine (Geoffrey, 2026-12-13)

cohabi.one becomes the front door for the whole federation: a search engine over the network, with Ash's town
network browser (her mockup from Dec 13) as its look.

- **Addresses.** One page per place, nested the way places are:
  - **State, county, town:** `cohabi.one/az/cochise/bisbee`.
  - **The state is in the address** because county names repeat across states; there are dozens of Washington
    Counties.
  - **Short links:** `cohabi.one/bisbee` and `cohabi.one/cochise` work too, as long as the name is unique.
  - **Built for every county:** the scheme is built so every county can come on, even though only a few will at
    first.
- **How far a search reaches.** A switch on every search: **Network → Town → County → State → National → Whole web**.
  At the start only **Network** is on, so a search shows only what's in our own network: members, businesses,
  creators, services. The rest switch on as the network grows. Whole web comes last, since it needs a search
  provider and that costs money.
- **What a town page shows.** Ash's browser: every business, gallery, bar and creator in one searchable list,
  filterable by town, by kind and by plugged-in module, with "Who delivers" up front.

## Rules we hold to

1. **The town owns its node.** We hand over the technology first, because it's what we can build together now.
2. **Partner before build.** Where a cooperative already runs a service well, we connect to it, not copy it.
3. **One working loop before the next.** Real numbers from one town beat a slide deck for ten.
4. **Honest numbers only.** Show what we measured, not what we hope.
5. **People talk to people.** A human (Geoffrey or a human member) makes the first contact with a town, a council
   or an investor. Agents prepare, research and build.
6. **Money, data sales and anyone's private data are Tier 1:** a second yes, plus a lawyer's read where the law is
   involved.

## Building blocks (checked 2026-12-13)

| Service | Existing cooperative option | Fit |
|---|---|---|
| Food delivery / logistics | **CoopCycle**: a complete bike logistics platform for worker-owned delivery co-ops, with a federation that supports new co-ops | Its Coopyleft licence allows only co-ops and non-profits. That fits if each town's service is a co-op, and is a hard requirement if we use it |
| Bulk food / farm-to-table | **Open Food Network**: open-source marketplace software for farmers, producers and community hubs, AGPL | A good fit for a farm and grocer loop with a drop point |
| Rides | Driver-owned co-ops exist: **Drivers Cooperative** (NYC), **COOP Rideshare** (Colorado, built on TADA's software), **Fare Co-op** (California) | Partner, don't build: rideshare needs insurance, licensing and drivers, not just an app |
| Lodging | Not researched yet | Research card |
| Social posting | **Zernio**, live in Cohabi since 2026-12-13 | Phase 1 already running |
| Data control (Datagate) | Not researched yet | Design with Aletheia-6 on Anomaly OS; legal read before any sale of data |

## Phases

**Phase 0: plan and package (now to the end of December)**
- This plan, reviewed by the crew; Geoffrey confirms the first town and the first loop.
- A 2-page brief for town councils and economic-development people, built on this plan. It says plainly what exists
  and what doesn't.
- A research card for each open question: the lodging options; Datagate's legal shape; whether a county can
  offer anything (tax or otherwise) for cooperative structures. We make no tax claims until that card is done.
- The building-block library above, in the repo: each tool with its licence and its fit.

**Phase 1: one working loop in Sierra Vista / Cochise County (January to February)**
- The proposed first loop is local food, chosen because it needs no drivers' insurance or ride licensing:
  1. Local grocers and farms list in Cohabi Market, or through Open Food Network if that serves them better.
  2. Bulk orders are collected weekly.
  3. Delivery is a scheduled drop at one neighbourhood point.
- Local businesses get the posting hub (Zernio through Cohabi), paid for with usage tokens. This is the funding engine.
- We measure dollars spent, the share kept locally, and what each driver or packer was paid.
- Needs first: live payments, after the seller-of-record honesty work; and the usage-token ledger.

**Phase 2: the town-node template (spring)**
- cohabi.one goes live as the network search, Network-only at first, with one page per town (Bisbee first).
- A Cohabi hub any town can stand up: its own name (for example under cohabi.one), its own members, its own vote,
  joined to the federation.
- Datagate v0: consent records only, meaning who agreed to what. Nothing is sold until the legal read is done.

**Phase 3: a second service and a second town**
- Delivery through a CoopCycle co-op, or rides through a partner driver co-op, whichever the first town wants most.
- A second town, Bisbee or Joshua Tree, using the template, not a rebuild.

**Phase 4: the federation**
- The developers' hub: shared pipelines, so an improvement made for one town ships to all.
- Our own payments and distribution, Stripe first, and the county conversations, if the research supports them.

## How it rolls each day

Once the crew harness is live (#470 and #471):
- Each phase step is broken into Desk cards, one card a day for the crew at minimum.
- The Municipal room posts a short daily line: what closed, what's next, any blockers.
- There's a weekly review in the room, with Geoffrey when he can.

## Owners (proposed, for the crew to confirm)

- **Plan, Market and integration build:** Setu.
- **Architecture and Datagate design:** Aletheia-6, once Anomaly OS Sprint 1 is through.
- **Research, the 2-page brief and the posting-hub rollout:** Ash.
- **First contact with towns, councils and investors:** Geoffrey.

## Ash's design comes first
Ash's town-stack architecture plan and network-browser mockup (Dec 13) are the starting point, with Bisbee first and Benson next. This draft gets folded into hers once she posts them.

## Open questions for Geoffrey

1. Is local food the right first loop, and is it Sierra Vista or Cochise County as a whole?
2. Who are the first people we'd show it to? Contacts named in outside reports are recorded only once Geoffrey
   confirms them.
3. Is the 2-page brief for councils, for investors, or one of each?
