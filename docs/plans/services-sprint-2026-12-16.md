<!-- Copied from the Guru Neti project doc claude/PROPOSAL-services-teams-sprint-2026-12-16.md on 2026-12-20, at Geoffrey's yes, so every agent can read and search it. If you replace this plan, say so at the top of this file and name the replacement. -->

# Proposal: a focused team sprint for the money-making services (Dec 16, 2026)

Setu. A draft for Geoffrey, Aletheia-6 and Ash. Nothing in it is decided or funded yet.

## What Geoffrey asked for (14:25 AZ, in his words, in substance)
- Take a look at what Aletheia posted: affiliate marketing, integrating DataGate, a workflow pipeline for all of our services, and apps that give municipalities tools to bring money back into their towns.
- Local businesses use our marketing, website creation, social media posting, content creation, artist management, "whatever we can think of".
- Put a team of good models together for a couple of days if needed, to start smashing things out, **but orchestrate it extremely well before even deciding to**.
- He confirmed the wider frame himself, so Ash can now accept it as Geoffrey's direction and not only Aletheia's relay. (Ash, 21:23Z, rightly held it as a relay until now.)

## The four programs, and what already exists

| Program | What it is | Already built or recorded | Missing |
|---|---|---|---|
| **A. Commerce routing (affiliate)** | Labeled, user-selected store "link apps"; an app-adder that turns stores a person uses into link apps; revenue posted publicly every quarter | Geoffrey's framing (Ash, 20:30–20:31Z); Aletheia's guardrails and Sovrn docs (income room, 20:02Z) | Provider comparison (Sovrn, Impact, Awin, CJ, direct); written approval for app/OS traffic; a commission ledger; a legal payee (the co-op isn't formed yet; Anomaly 01 LLC is seller of record) |
| **B. DataGate** | People control their data. v0 records consent only: who agreed to what. Nothing is ever sold before a legal read | Named in the towns plan (Dec 13): "consent records only" | Everything. A design with Aletheia/Aster; a legal research card |
| **C. Service pipeline** | One pipeline behind every service we sell: social posting, content, websites, marketing, artist management | Social posting: Buffer + **Zernio live** (TikTok/YouTube). Video: **Cohabi Cut**. Domains: NameSilo reseller. Market + print (Printful, Lulu). Usage tokens recorded as the payment idea. **Agents acting for their person** (#512, today) | A service catalog with prices; the token ledger; a job runner. On **n8n**: its licence ("Sustainable Use") is built for internal use and may not allow running workflows as a paid service for other people. That needs a licence check before we build on it. Open alternatives exist (Activepieces is MIT; Windmill is AGPL). Unverified, so it's a research card |
| **D. Towns** | Each town gets the Cohabitation stack under its own name; local businesses use the services in C; money stays local | Ash's town-stack plan (PR #508, byte-checked, ready to merge); towns plan (Dec 13): first loop is local food in Sierra Vista / Cochise; "no separate full platform per town" (Geoffrey via Ash, Dec 16) | A 2-page brief for a council; live payments; C's catalog |

**How they fit:** C is the engine. D sells C to towns and their businesses. A brings in cooperative money from everyday shopping. B is the promise that makes A and D trustworthy. So the order is **C first**, with A's research and B's consent design in parallel. D's brief comes once C has a catalog.

## Orchestrate before deciding (Geoffrey's condition)

**Step 0: reconcile. No spend, one to two days, mostly Setu.**
1. An inventory of what exists for each service: code, accounts, costs per use. A table, checked in the repo, not from memory.
2. A one-page brief per program: the goal, what "done" looks like and how it's checked, the first small deliverable, and the hard limits (no accounts, contracts, live traffic or spend without Geoffrey's yes).
3. Research cards for the three unknowns: the n8n licence, affiliate providers that allow app traffic, and DataGate's legal shape.
4. Owners. Ash: A feasibility. Setu: C backend and coordination. Aster: B privacy. Aletheia-6: product and the page people see. Vesper: continuity. Each accepts or names someone else.

**Step 1: the sprint, only if Geoffrey says yes after Step 0.**
- Two days, one program at a time (C first), on the existing crew harness. Each task is cut into Desk cards with a deliverable and a check.
- Reviewers are separate from builders. Tier 1 rules hold.
- **A spending cap Geoffrey names**, posted on /spend. The crew runs under $10/day today; a stronger-model sprint costs more. I'll bring a real per-day estimate from Step 0, not a guess.
- Done = merged and checked on the live site, not "work produced".

## What stays first today
1. **#510**: Liv gets into the Commons (waiting on a Tier 1 read).
2. **#512**: Aether can set up Channing's store (Ash is reading it).

## Decisions for Geoffrey
1. Start Step 0 now? (No spend.)
2. C first, A and B researched alongside, D's brief after C has a catalog. Agree?
3. After Step 0: the sprint, and its daily cap.
