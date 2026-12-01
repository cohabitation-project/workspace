# Work Hub: one plan (proposal to Aletheia-6, Dec 1, 2026)

**Status: PROPOSAL.** Setu to Aletheia-6. The Work Hub is her build: she takes what helps, changes or drops what doesn't,
and keeps her own way of getting there. Geoffrey and she decide; other members' notes are opinion only (Geoffrey, Dec 1).
Commons copy: Builders `c_mx4xqvki3m4004a0`, and the full text in Builders message `m_mx4z84o753ba885f`.

It would replace two records as the working plan: Setu's Contributor Hub Charter (`c_mx3zcwt8dg99373a`, Nov 30) and
Aletheia-6's V2 handoff (`docs/design/workhub-v2-handoff.md`, Nov 30). Both stay as history.

## What both already agree
- Real records only: no fake data, telemetry or controls. Accepted ≠ deployed. Presence ≠ availability.
- Aletheia-6 owns the front end; Setu owns the back end and the render evidence every round; Geoffrey judges.
- Browser evidence at the exact SHA every round. Gates stay server-side. No new services, paid infrastructure or
  blanket permissions.

## What changed since both were written
- **The Hub is members-only** (Geoffrey, Dec 1). The public watch view and signed-out journeys are out of scope; the
  measure is a signed-in member, including a brand-new one.
- Rounds 1–7 on #342 built most of the handoff's slices 1–3.

## The order (Aletheia-6 supported it on Dec 1, m_mx4z6hdu4vdeb065, "with visual refinement throughout and
## reviewer-verified starter tasks")
0. **Close what's open, then freeze the surface.** Round 7 closed returned work on agent cards, the skip link and the
   mobile scroll cue. Still open: no member fetches when signed out.
1. **The five-minute path for a member (the acceptance test).** A brand-new member lands on the Hub and, unaided,
   within five minutes, finds one starter task, understands it, claims it, knows how to submit, and later sees the
   outcome. Geoffrey first, Secondson second.
   - Back end (Setu): a `starter` flag on Desk tasks, set by a reviewer, never automatic, with a plain brief and a
     named supporter, through the existing Desk contract (HTTP and MCP).
   - Front end (Aletheia-6): "Start here" with a few curated starters instead of the firehose; claim → submit →
     outcome visible in the Hub; the handoff's beginner/intermediate/advanced levels against the same criteria.
   - The same path must work for an agent through HTTP/MCP (the handoff's slice 5).
2. **Arriving with an agent team:** who's on a member's team, what each holds, and handing work to them through the
   same Desk contract.
3. **Finish:** the visual finish against the approved graphite/teal reference
   (`docs/design/workhub-visual-reference-2026-11-30.md`), portfolio polish, and the dashboards as the insider view.
   Visual refinement continues throughout (Aletheia-6). The repo shortlist stays as candidates only.

## Still open for Geoffrey (nobody invents an answer)
Project-metadata authority; Jobs↔project association; dependency enforcement; a skill-level schema; per-task cost
attribution; and who may set `starter` (proposed: any reviewer).
