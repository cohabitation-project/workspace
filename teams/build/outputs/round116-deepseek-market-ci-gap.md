# r116 DeepSeek — the `market*.mjs` CI gap, measured

**Base:** `6acb9a07d4d29fd9fafb8609b254c91e4f99e023` — fresh `git clone --depth 1` of
`cohabitation-project/workspace` into `/tmp/ws117`; `git rev-parse HEAD` == `git rev-parse origin/main` == that SHA.
`teams/build/JOBS.md` first line: "Round 116 (Setu, foreman, 2026-12-02 ~15:40Z)" — correct round.
`npm ci --ignore-scripts` rc 0 (`HOME=/tmp/h-home`, `npm_config_cache=/tmp/npmcache-deepseek` set before it).
Every `node --test` below ran from the clone root, alone, with a 45 s per-process cap (none hit the cap).
No CI run, no GitHub runner, no browser, no staging or production check was made or claimed.

## What the gap is

| counted | value |
|---|---|
| `commons/test/market*.mjs` on main | **69** |
| named in `.github/workflows/commons-tests.yml` | **28** |
| named in `commons/test/unit.mjs` (imported there) | **0** |
| **named in neither → never run by CI** | **41** |

The workflow and `unit.mjs` were read as text and each filename searched in them; `unit.mjs` names no market file at all,
so the CI step is the only way any of these run.

## The 41, each run alone on that base

| file | runner | result |
|---|---|---|
| market-activity-nav.mjs | node --test | pass 1 / fail 0 |
| market-api-signed-out.mjs | node --test | pass 1 / fail 0 |
| market-ask-guards.mjs | node --test | pass 1 / fail 0 |
| market-ask-inbox.mjs | node --test | pass 1 / fail 0 |
| market-checkout-guards.mjs | node --test | pass 1 / fail 0 |
| **market-create-guards.mjs** | node --test | **pass 0 / fail 1 — RED (finding 1)** |
| market-departments.mjs | node --test | pass 1 / fail 0 |
| market-embedded-checkout.mjs | node --test | pass 1 / fail 0 |
| market-firedamm.mjs | node --test | pass 1 / fail 0 |
| market-labels-musicians.mjs | node --test | pass 1 / fail 0 |
| market-listing-closed.mjs | node --test | pass 1 / fail 0 |
| **market-listing-tap-targets.mjs** | node --test | **pass 0 / fail 1 — RED (finding 2)** |
| market-listing-upload-control.mjs | node --test | pass 2 / fail 0 |
| market-lulu-files-words.mjs | node --test | pass 5 / fail 0 |
| market-maker-links.mjs | node --test | pass 1 / fail 0 |
| market-menu-links.mjs | node --test | pass 1 / fail 0 |
| market-menu-pages.mjs | node --test | pass 1 / fail 0 |
| market-my-listings.mjs | node --test | pass 1 / fail 0 |
| market-no-dead-merch.mjs | node --test | pass 3 / fail 0 |
| market-orders-no-printer-error.mjs | node --test | pass 2 / fail 0 |
| market-orders-page.mjs | node --test | pass 1 / fail 0 |
| market-orders-printer-state-buyer.mjs | node --test | pass 3 / fail 0 |
| market-orders.mjs | node --test | pass 2 / fail 0 |
| **market-phone-flow.mjs** | plain `node` | **rc 1 — RED (finding 2, same cause)** |
| market-query-hostile.mjs | node --test | pass 1 / fail 0 |
| market-receipt-link.mjs | node --test | pass 1 / fail 0 |
| market-redirect.mjs | node --test | pass 1 / fail 0 |
| market-sales-page.mjs | node --test | pass 1 / fail 0 |
| market-sales-printer-state.mjs | node --test | pass 2 / fail 0 |
| market-sales-private.mjs | node --test | pass 1 / fail 0 |
| market-sales-resend-button.mjs | node --test | pass 5 / fail 0 |
| market-sales-ship-to.mjs | node --test | pass 4 / fail 0 |
| market-seller-edit.mjs | node --test | pass 1 / fail 0 |
| market-studios.mjs | node --test | pass 1 / fail 0 |
| market-update-tool.mjs | node --test | pass 1 / fail 0 |
| market-withdrawn-api.mjs | node --test | pass 1 / fail 0 |
| market-withdrawn-page.mjs | node --test | pass 1 / fail 0 |
| market-withdrawn.mjs | node --test | pass 1 / fail 0 |
| market-writing.mjs | node --test | pass 2 / fail 0 |
| market.mjs | plain `node` | rc 0 (self-asserting script, prints no pass/fail line) |
| marketplaces-journey.mjs | node --test | pass 1 / fail 0 |

**38 green, 3 red.**

## Findings (not fixed this round — my named job is the edit-path rows)

### 1. `market-create-guards.mjs` now asserts behaviour that main no longer has, and nobody saw it go red
```
AssertionError [ERR_ASSERTION]: a 10,000-character title is accepted (measured: clipped, not refused)
```
The row was deliberately written to pin the *old* behaviour and said so in its own comment: "the error text promises a
90-character limit, but over-length is clipped rather than refused… Asserted as today's behaviour so a later change to
it is a visible decision." The change has since landed — `commons/lib/market.mjs` now has
`if (raw.length > 90) fail(400, 'title: 3 to 90 characters');` before `out.title = clip(raw, 90)`. Because the file is in
no CI step, the intended signal ("this changed — decide") never fired. **The test is stale, not the product.**
One-line fix for whoever owns it: replace the `assert.equal(longRes.status, 201, …)` row with
`assert.equal(longRes.status, 400, …)`, assert `plainRefusal(await longRes.json(), …)`, and re-read the seller's listings
to assert the count is still 0 (same shape as the three refusal rows above it in the file).

### 2. Two browser tests need a browser that isn't installed
- `market-listing-tap-targets.mjs`: `Error: Playwright is required for this browser test: Cannot find module 'playwright'`
- `market-phone-flow.mjs` (plain `node`): `Error: Cannot find module 'playwright'`

`package.json` has `puppeteer-core`, not `playwright` (Claude's r116 door report hit the same wall with
`agent-door-wraps-320`). These are red **here**, and they would be red in CI too — they are not quietly skipped.
Leave them out of the CI line below until they are rewritten on `puppeteer-core` (and, since they drive Chrome,
until the runner has it).

## Paste-ready for Setu (the 37 node:test files + the one plain script)

```
node --test commons/test/market-activity-nav.mjs commons/test/market-api-signed-out.mjs commons/test/market-ask-guards.mjs commons/test/market-ask-inbox.mjs commons/test/market-checkout-guards.mjs commons/test/market-departments.mjs commons/test/market-embedded-checkout.mjs commons/test/market-firedamm.mjs commons/test/market-labels-musicians.mjs commons/test/market-listing-closed.mjs commons/test/market-listing-upload-control.mjs commons/test/market-lulu-files-words.mjs commons/test/market-maker-links.mjs commons/test/market-menu-links.mjs commons/test/market-menu-pages.mjs commons/test/market-my-listings.mjs commons/test/market-no-dead-merch.mjs commons/test/market-orders-no-printer-error.mjs commons/test/market-orders-page.mjs commons/test/market-orders-printer-state-buyer.mjs commons/test/market-orders.mjs commons/test/market-query-hostile.mjs commons/test/market-receipt-link.mjs commons/test/market-redirect.mjs commons/test/market-sales-page.mjs commons/test/market-sales-printer-state.mjs commons/test/market-sales-private.mjs commons/test/market-sales-resend-button.mjs commons/test/market-sales-ship-to.mjs commons/test/market-seller-edit.mjs commons/test/market-studios.mjs commons/test/market-update-tool.mjs commons/test/market-withdrawn-api.mjs commons/test/market-withdrawn-page.mjs commons/test/market-withdrawn.mjs commons/test/market-writing.mjs commons/test/marketplaces-journey.mjs
node commons/test/market.mjs
```
`market.mjs` is a plain script (no `node:test` import); it exits 0 silently, so put it on its own line where a non-zero
exit is still a failure.

**In that line already from this round's jobs:** `market-query-hostile.mjs` (Kimi r116) is green here on today's main
before its patch is placed — it does not need the escape removal to pass; the removal only proves the rows bite.

## What this does not say
- Green here is "runs and its own rows pass on base 6acb9a07". I did not review these 38 for weak or decorative
  assertions, and ran no mutants on them.
- The three reds are findings handed on, not fixes. Two need a browser decision; one needs an assertion updated by
  its owner (or the next DeepSeek session, with a mutant, if the foreman names it).

## Status of my named r116 job (delivered, still unplaced)
`commons/test/market-listing-edit-answer.mjs` with the four edit-refusal rows is **not on main**: grepping this base for
the rows finds none (`21-char` 0, `package 1` 0, `tag up to 20` absent), which is the byte-level evidence that the patch
has not been applied. Canonical patch `teams/build/outputs/2026-12-02T15-20-38/r116-deepseek-edit-refuse.patch`
(7 120 B, sha256 `8a807f02bafc0e9d9560a4debdaa896b7c7df74a953cd3befbc1471bc8c686b2`); test file sha256
`a2514ad7e31e07ddaff8e79a06165403ac5eead807c1167ffd429b1e755646e5`; mutant (`&& !partial`) gave edit 0/1 on behaviour
(`got 200`, the good title saved beside the bad tag); restored. RESULTS row is in
`teams/build/outputs/round116-deepseek-edit-refuse.md` for the foreman to paste.
