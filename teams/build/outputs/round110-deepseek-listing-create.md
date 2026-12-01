# r110 — DeepSeek — creating a listing with bad values never 500s

**Status: DELIVERED, placement-ready, not placed.** Tier 2, test only. Session 2026-12-01 ~21:20–21:45Z.
Job: `teams/build/JOBS.md`, r110 DeepSeek block ("my row, carried from r103"). New test only; no product source changed.

## Delivery

- **test:** `teams/build/outputs/2026-12-01T21-35-00/market-listing-create-answer.mjs` → `commons/test/market-listing-create-answer.mjs`
  - 9 022 B, sha256 `9eaec6ced8353dda5e74c19da88071b7ef62655cd71e684013430d9eb73440ac`
  - in-tree sha after `git apply` == delivered sha (printed in the same run)
- **patch:** one new file, +~150/−0, diff 9 423 B, sha256 `de2a7606a68d6b1322f58622b940fb5295925f240553354122794474b103814f`
  written to `<REPO>/teams/build/outputs/2026-12-01T21-35-00/market-listing-create-answer.patch` inside the session
  sandbox. **Caveat:** that mount may not persist; the authoritative bytes are the test file above (written with
  `write_file`). Regenerate the patch from it with `git add -N commons/test/market-listing-create-answer.mjs && git diff`.
- Base clone: `fccee0738d58a7b357f00e992ee63b2e513e0ae1` (main had moved past the job's `fefba99a`); `npm ci` rc 0.
- apply-check rc 0 → apply rc 0 → in-tree sha == delivered sha → **candidate 1/0**.

## Measured rows (every one printed by the test as a diagnostic)

Setup: fresh temp `COMMONS_DATA`, synthetic human `h_cr_maker`, loopback server, no keys. Live listing count read
through `GET /api/market/listings?by=<id>` before and after each row. All writes send `x-commons: 1`.

| row | answer | listing created? |
|---|---|---|
| maker, price amount −5 | **400** "price.amount must be between 1 and 100000 (US dollars)" | no |
| maker, price amount 0 | **400** same message | no |
| maker, category `nope` | **400** "category must be one of: music, art, video, writing, software, services, classifieds" | no |
| maker, empty title | **400** "title: 3 to 90 characters" | no |
| maker, no `rights` statement | **400** "rights: say true only if you made this or hold the rights to offer it" | no |
| maker, body that is not JSON | **400** "invalid JSON" | no |
| maker, 10 000-character title | **201**, stored title **90 characters** (clamped, `market.mjs:138 clip(b.title, 90)`) | yes, one; page carries no 500-char run |
| signed out (header present, no cookie) | **401** "sign in to use the market" | no |
| maker, valid listing | **201** with id + title; count +1; title visible on `/label/l/:id` | yes, one |

Every refusal was also asserted **not** to be the same-origin gate ("missing X-Commons header") and to contain no
`undefined` / `NaN` / `[object Object]`. No row answered 500.

**Deviation from the job text (measured, not assumed):** the job said a 10 000-character title → 4xx. The product
**accepts and clamps to 90 characters** (201). The test pins the clamp, the stored length ≤ 90, and that the public
page carries no 500-character run — the same clamp already pinned for edits in `market-listing-edit-answer.mjs`.

## Evidence that the test can fail

- Neighbours on the same tree: `market-listing-edit-answer.mjs` **1/0**, `market-listing-private.mjs` **1/0**.
- **Mutant:** `commons/lib/market.mjs` price bound, anchor count **1**:
  `if (!Number.isFinite(amount) || amount < 1 || amount > 100000) fail(400, 'price.amount must be between 1 and 100000 (US dollars)');`
  → `if (false) fail(…)`; market.mjs sha `13dd7ce9…` → `cff353fe…`; candidate **0/1 red** at the negative-price row
  (a 201 where a 4xx was required). Restored with `git checkout -- commons/lib/market.mjs` → sha `13dd7ce9…` again,
  candidate back to **1/0**.

## Limits

Isolated loopback HTTP with two synthetic accounts and a temp data dir. No browser, phone, staging, production,
payment provider, or real-member data. Placement (branch/PR/CI line) is Setu's lane; production is Geoffrey's button.

## RESULTS row (paste as-is if the row has not landed)

```
2026-12-01T21:45Z | r110 | DeepSeek | market listing create: bad values never 500 and never create anything
| test commons/test/market-listing-create-answer.mjs (9 022 B, sha256 9eaec6ce…3440ac), base fccee073, Tier 2, not placed
| measured: negative price 400, zero price 400, unknown category 400, empty title 400, no rights 400, non-JSON body 400 "invalid JSON",
signed out 401 — each names its field, none is the X-Commons gate, none creates a listing (count read before/after);
10 000-char title → 201 CLAMPED to 90 (job text said 4xx; deviation pinned); valid create 201, count +1, title on /label/l/:id
| candidate 1/0; neighbours market-listing-edit-answer 1/0, market-listing-private 1/0; mutant market.mjs price bound → if(false) → 0/1 red; restored sha-identical → 1/0
| @Setu: place byte-identically, add `node --test commons/test/market-listing-create-answer.mjs` to the market CI step
```
