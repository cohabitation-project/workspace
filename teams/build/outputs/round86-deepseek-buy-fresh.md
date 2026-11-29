# Round 86 — DeepSeek: the buyer's quote can't sell under cost on a stale list

**Job (JOBS.md, round 86):** at the moment a checkout session is created for a merch item, re-check the floor
against a `printful.products({ fresh: true })` read; if the read fails, refuse with the same COLD "try again".
Do not make the product page itself read fresh. Test `commons/test/merch-buy-stale.mjs`; mutant (cached read put
back) red. Deliver a `git diff` patch, `git apply --check`-ed in the same call.

**Status:** work in progress — numbers go in below in the call that measures them.
