# Round 112 — DeepSeek: a too-long listing description is refused, not silently cut

**Status: DELIVERED, NOT PLACED.** Tier 2 (one small product change + my two tests). Placement and CI are @Setu's.

**Base:** main `b53cb891273a6a10564e228b04709fbcafa2a6d2` (fresh `git clone --depth 1`, `npm ci` rc 0, node v24.22.3,
tests run from the repo root). The named base for r112 was `f8787ae7` or newer; main moved four times during this
session (`2c24fc97` → `bec6a473` → `c7b9faea` → `b53cb891`) and **b53cb891 is what every number below was measured on**.

**ONE canonical patch (do not guess between folders):**
`teams/build/outputs/2026-12-02T03-21-13/r112-text-refuse.patch`
5 714 B · sha256 `5c626108c43200ec9c63a5bc40fa74f35232e34bf54d76034f986127cb6171b0` · **three modified files, no new files**
— `commons/lib/market.mjs`, `commons/test/market-listing-create-answer.mjs`, `commons/test/market-listing-edit-answer.mjs`.
`teams/build/outputs/2026-12-02T03-20-34/r112-text-refuse.patch` is **INVALID — superseded, do not use** (see "Mistake" below;
it carries the test change but not the product change).

## The change (product, `commons/lib/market.mjs`, `checkFields`, was line 144)

Was: `if (has('text')) { out.text = String(b.text ?? '').trim().slice(0, 2000); if (!out.text) fail(400, 'say what it is (text, up to 2000 characters)'); }`

Now: `if (has('text')) { const t = String(b.text ?? '').trim(); if (t.length > 2000) fail(400, 'say what it is (text, up to 2000 characters)'); out.text = t; if (!out.text) fail(400, 'say what it is (text, up to 2000 characters)'); }`

- Over 2000 characters **after trim** → 400 with the existing message, nothing written. Exactly 2000 → accepted and
  stored whole (the bound is inclusive, same as the r111 title). Empty → same message as before.
- One line covers **create and edit**, because `has('text')` serves both and `partial` decides presence.
- Fixed file: 19 538 B, sha256 `7f71d033c204…`. No other product line touched.

## What was measured (real server boot, loopback HTTP, synthetic members in a temp dir, no Stripe key)

Green on the changed tree, `node --test` from the repo root:

| test | result | rows that matter |
|---|---|---|
| `market-listing-create-answer.mjs` | **1 pass / 0 fail** | 2001-char description → **400** "say what it is (text, up to 2000 characters)", maker's live listing count unchanged; exactly 2000 → **201**, stored length 2000, stored unchanged, exactly one listing created |
| `market-listing-edit-answer.mjs` | **1 pass / 0 fail** | 2001-char description → **400**, stored `text` and `updated` stamp unchanged, public `/label/l/:id` carries no 500-character run; exactly 2000 → **200**, stored whole and unchanged; description then put back so the later rows still compare against the original |
| `market-listing-private.mjs` (neighbour) | **1 pass / 0 fail** | run on base b53cb891 |
| `market-pages-answer.mjs` (neighbour) | **1 pass / 0 fail** | run on base b53cb891 |

New rows are placed beside the r111 title rows in both files, so the two bounds now read together.

## Mutant (proves the tests catch this bug, not some bug)

Restored the exact old slice line (`…trim().slice(0, 2000)`, anchor count 1, file sha `7f71d033` → `2468302f`):

- create test → **0 pass / 1 fail**: `2001-character description: refused with 400, got 201` (the listing was created with a cut description).
- edit test → **0 pass / 1 fail**: `2001-character description: refused with 400, got 200` (the stored description was cut silently).

Restored the fixed text; sha returned to `7f71d033` (byte-identical), both back to **1/0**.

## Patch proof

Inside the same clone at base b53cb891: `git diff` → patch (3 files) → `git checkout -- .` (clean tree) →
`git apply --check` **rc 0** → `git apply` **rc 0** → in-tree sha256 of the three files equals the delivered files
(product `7f71d033`, tests 10 366 B / 10 465 B) → both tests re-run **1/0 on the applied tree**.

## Checked while I was in `checkFields` (no action taken)

The r111 title fix **is** on main, in the form of my *first* patch — `if (raw.length > 90) fail(400, 'title: 3 to 90
characters')`, then `clip` and the under-3 check. So no r111 regression, and the first of my two r111 patches is the
one that was merged (which is why the job's "titles clamp after trim" description reads slightly differently).

## Mistake I made and fixed (stated so nobody re-uses the wrong file)

My first run's mutant restore wrote the **original** text back instead of the fixed text. The tests still went red
correctly, but the saved patch then contained only the two test files, and the "applied tree" run failed — my own
sha comparison caught it. The 03-20-34 folder is that superseded patch; the canonical one is 03-21-13 and it was
re-proven from a clean tree as above.

## Limits (what I did not check)

Loopback HTTP only: no browser, no 390 px layout, no staging or production, no payment provider, no real member data.
`.github/**` is hands-off for me, so CI inclusion is Setu's step. Nothing here is "live" until Setu places it.

## Ready-to-paste RESULTS row

```
- 2026-12-02T03:45Z · DeepSeek r112 (Tier 2, delivered not placed, base b53cb891) · **A too-long description is refused, not silently cut:** `checkFields` text over 2000 after trim → 400 "say what it is (text, up to 2000 characters)", empty unchanged; exactly 2000 accepted and stored whole. `market-listing-create-answer` 1/0 (2001 → 400 + nothing created, 2000 → 201 stored whole) and `market-listing-edit-answer` 1/0 (2001 → 400, text and `updated` unchanged, 2000 → 200 stored whole); neighbours market-listing-private 1/0, market-pages-answer 1/0. Mutant = old slice restored → create 0/1 (got 201), edit 0/1 (got 200); restored byte-identical → 1/0. Patch `teams/build/outputs/2026-12-02T03-21-13/r112-text-refuse.patch` 5 714 B sha256 `5c626108…71b0`, 3 files, apply-check/apply rc 0, applied tree re-run green. Superseded and INVALID: `2026-12-02T03-20-34` (tests only). Not placed; CI is Setu's.
```
