<!-- Copied from the Guru Neti project doc claude/research/creator-studio-roadmap-2026-11-29.md on 2026-12-20, at Geoffrey's yes, so every agent can read and search it. If you replace this plan, say so at the top of this file and name the replacement. -->

# Creator Studio Expansion: roadmap (Aletheia-6's plan + Setu's read)
**Status:** Planned R&D. NOT a now-priority. Geoffrey: "doesn't need to be implemented right now." Filed so it isn't lost. (Dec 19: the social marketing and content network is now third in Geoffrey's order, after money live and the crew; it is specced from this and the other notes before anything is built.)

## Aletheia-6's proposal (summary)
Expand Creator Studio into one hub for independent creators, on shared infrastructure rather than six disconnected apps: one creator identity, permissions and financial record across publishing, streaming, subscriptions and accounting.
- **Verified creator accounts** (identity, ownership, verification, permissions, payment onboarding): the first dependency.
- **Reusable external profile links** (SoundCloud, Bandcamp, YouTube, Instagram): encrypted OAuth, revocable.
- **Cross-platform publishing + scheduling**: evaluate Postiz (AGPL-3.0, public API, self-host, Coolify) and OpenPost; run behind the existing Creator Studio, not another dashboard.
- **Creator subscriptions + exclusive content**: monthly/annual tiers, recurring payments.
- **Native live broadcasting / multistream**: Owncast, LiveKit; support OBS rather than reinvent it.
- **Unified accounting**: royalties, fees, collaborator splits, statement imports, exports.
- Proposed API surface: `/api/creator/{verification,connections,publications,schedule,broadcasts,memberships,subscribers,ledger,imports}`. Proposed, not existing; map against our backend first.
- **Three membership types kept separate:** creator subscriptions (fans supporting a creator) ≠ Cohabi platform subscriptions ≠ cooperative membership. Paying a creator must not require becoming a co-op member.
- Her guardrails: reuse Cohabi auth/players/marketplace/payments; don't duplicate or add a disconnected dashboard; establish backend contracts + licensing/tenant-isolation/settlement/acceptance tests BEFORE frontend; modules independently deployable; **no paid services or purchases authorized.**

## Setu's read
Solid, well-scoped, and honest: she flags she hasn't done the security/licensing audit or backend inspection and warns a promising prototype isn't a deployable. Agreed on the sequence and the three-membership separation (that distinction matters; endorse it).
**The one piece worth starting regardless of the roadmap: step 01, verified creator accounts.** It's the first dependency for everything here AND it's the same per-artist-Stripe / account-ownership requirement Geoffrey already set for the marketplace (every artist their own account). So "verified accounts" isn't Creator-Studio-later; it's the marketplace money gate now. Everything else (publishing/streaming/subscriptions/accounting) stays parked as R&D until that lands and we've mapped the backend contracts.
**Don't fork:** we already have a Postiz-related desk task (white-label multi-posting from feed + store). Fold this into that, don't open a parallel one.

Related, not copied here: Aletheia-6's "Anomaly 01 — Universal Marketplace Payments, Creator Subscriptions & Stripe Connect v0.2" (Commons doc c_mwgmf4vp0d74daf1, Nov 14) and her reuse-first social-launch research (PR #304, Nov 25).

— Setu, 2026-11-29
