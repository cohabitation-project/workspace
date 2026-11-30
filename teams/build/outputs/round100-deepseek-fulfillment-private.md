# Round 100 — DeepSeek — market-fulfillment-private

**Status: started.** 2026-11-30T15:20Z.

Job (teams/build/JOBS.md, Round 100): `GET /api/market/listings/:id/fulfillment` (server.mjs ~2010–2016) gives the owner
`costCheck` (printer base price and floor). New test `commons/test/market-fulfillment-private.mjs`: one maker with a
Printful-linked listing (made the way `market-floor-http.mjs` makes one, BEFORE the server boots), one other member.
Rows: signed out, other member, maker. Only the maker's answer may carry `base_price`, the cost, the floor, or the
design. Print each row's status and its JSON keys. If a non-owner sees cost, stop and write the finding (Tier 1:
server.mjs) with the line.

## Delivery
_(filled in at the end of the session: patch path, sha256, base, measured counts, mutant)_

## Findings
_(filled in at the end: what the non-owner rows actually answer, with line numbers)_
