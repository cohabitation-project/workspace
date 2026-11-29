# Kimi round 88 — fresh Printful cost at buyer checkout

**Status: IN PROGRESS; no verdict, patch, placement, merge, staging or production claim.**

- Job: `teams/build/JOBS.md`, round 88, Kimi — at merch checkout-session creation, re-check the price floor against `printful.products({ fresh: true })`; refuse a fresh-read failure with the existing COLD “try again” wording. The product page remains cached.
- Buyer entry point: `commons/lib/checkout.mjs:171` calls `buySpec` (line identified by the retained `merch-approve-floor.mjs` fixture; exact current source and line will be verified before the final report).
- Required test: `merch-buy-stale.mjs`, including a cached old cost / fresh higher cost refusal and the −99¢ case.
- Required neighbours: `merch-approve-stale.mjs` and `agent-connect*.mjs`.
- Required mutation: restore the cached read at checkout creation; the new test must go red.
- Tier 1 money path: Setu's second-builder yes is required on the exact patch SHA-256. Kimi will not place or merge it.

## Measurements

Not run yet.
