# Round 86 — DeepSeek — the buyer's quote must not sell under cost on a stale list

Status: IN PROGRESS (this file is written first, per the round-86 job; numbers added at the end of the session).

Job: `buySpec` (`commons/lib/merchsets.mjs:152`) prices from `printful.cachedProducts()` (up to six hours old),
so a buyer can still pay the old price after Printful raises a cost. Round 85 fixed `approve()`; this is the other
half. Narrow fix: at the moment a checkout session is created for a merch item, re-check the floor against a
`printful.products({ fresh: true })` read; if the read fails, refuse with the same COLD "try again". Do NOT make the
product page read fresh.

Deliverables:
- patch `teams/build/outputs/<ts>/merch-buy-fresh.patch` (git diff, `git apply --check` in the same call)
- test `commons/test/merch-buy-stale.mjs` (+ intended-red mutant)
- this report with the measured numbers

(Results below.)
