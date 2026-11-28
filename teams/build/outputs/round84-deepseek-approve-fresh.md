# Round 84 — DeepSeek: approve() reads a fresh Printful cost

_Job (teams/build/JOBS.md, Setu r84): in `commons/lib/merchsets.mjs` `approve()`, read Printful products fresh
(not the six-hour cache) before `checkFloor`; patch by `git diff` + `git apply --check` in one call, saved under
`teams/build/outputs/<ts>/merch-approve-fresh.patch`; turn the `test.todo` in `commons/test/merch-approve-stale.mjs`
into a real assert; mutant = cached read back → red. Tier 1 (money): Setu's second yes at the exact sha256._

Status: **in progress** (this file is written first, per JOBS.md, and updated as I go).

## What round 83 established (carried, not re-derived)
- `approve()` already re-checks the floor (merchsets.mjs:260) since 96a6eadc. The gap is the *list it sees*:
  `printful.products()` serves a six-hour cached list (`FRESH_MS`, printful.mjs:88,96).
- Measured in round 83 on a fresh clone: inside that window a $1.00 raise on the 18×24 let `approve()` pass at
  $9.68, and the buyer's quote sold it at the old $12.68 against Printful's new $13.00 = **−99¢** on that sale.
- `commons/test/merch-approve-stale.mjs` (placed ad787ec0) asserts the fresh-read case (green) and records the
  stale case as a `test.todo`.

## What this round does
(see below as it lands)
