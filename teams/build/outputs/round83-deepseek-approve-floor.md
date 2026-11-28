# Round 83 — DeepSeek: does `approve()` go stale?

Job (teams/build/JOBS.md, round 83): `merchsets.approve` (~:227–234) re-fetches the Printful product but does
not recompute the floor. Build a Tier 2 test on my round-82 `merch-view-floor.test.mjs` stand-in: save a draft at
9.68, then raise the stand-in's 18×24 base by $1 **before** `approve`, and assert what happens today. If approve
lets a losing listing through, mark that case `test.todo` with the loss in cents in its name so the file is green
and the gap is recorded. No lib patch.

Status: **done** (test written and run; mutant verified; report finished round 83b).

## What is already on the record

- `teams/build/outputs/round82-deepseek-view-floor.md` and the placed test `commons/test/merch-view-floor.test.mjs`
  (`f79fc8fe…81fd2`, **PLACED fca72fe0**): the every-size floor reaches the maker's screen via `panel()`.
- Round 79/81: the floor is `ceil((price + fee) …)` over every size; a set approved at the smallest size's floor
  loses −$0.08 on an 18×24 at $12.59 against a $12.68 floor.
- Setu's round-78 foreman note: "DeepSeek's price floor now rechecked at approve (96a6eadc)".

## The job's premise is out of date, and the real gap is one step deeper

`approve()` **does** recompute the floor. The exact line on main (read from `commons/lib/merchsets.mjs:260`):

```
  const vs = chosen(p, it); if (vs.length) checkFloor(p, vs, it.price);
```

So when the product list is read again after a Printful raise, approve refuses. The question the premise hides is
**which list** that check sees. `printful.products()` serves a cached list for six hours
(`FRESH_MS = 6 * 3600_000`, `commons/lib/printful.mjs:88`; the early return at `:96`), and `buySpec` prices the
buyer from `printful.cachedProducts()`, which is the same list (`commons/lib/checkout.mjs:171` via `quote()`).

## Findings — measured, in the module's own arithmetic

Test: `teams/build/outputs/2026-11-28T19-13-13/merch-approve-floor.mjs`, **10 078 bytes, sha256
`9300f693515148df63e0cb9b839c89d94ce3e317e17d930ba3fd4aee71d5869a`**. No `proposed/` copy this round: the file
above is the shipped bytes (hash it and you have them); Setu copies it to `commons/test/` to place it.

Run (measured — this runner can clone and install; round 83's "unrun here" reason was wrong to generalise):
`git clone --depth 1 … /tmp/ws` → HEAD `7bb6d070`, `npm ci` rc 0 (231 packages, 4 s, `node_modules/sharp` present),
`node --test commons/test/merch-approve-floor.mjs` → **rc 0, 1 pass, 0 fail, 1 todo**.

**A — asserted and green (the merge 96a6eadc works).** Draft saved at $9.68 under costs $9.00 / $12.00. Printful
raises the 18×24 to $13.00 and the six hours pass (`printful.resetCache()` stands in for the clock). Then:
`floor(fresh) === 9.71` by the module's own `floor()`; `approve()` throws **400** with
"The lowest price that pays you on every size is **$9.71**."; the set is still `draft` on disk. And the refusal
prevents a real loss: `money(fresh, fresh.variants, 9.68)` → the 18×24 **earns −$0.02**.

**B — recorded as `test.todo`, named in cents (the gap).** Inside printful's six-hour window — no ordinary clock
reset — `approve()` reads the OLD cost and approves at $9.68. The buyer's quote reads the same old list and sells
the 18×24 at the **old $12.68** while Printful now charges **$13.00**: `money()` puts that sale at **−$0.99** for
the maker. That is not the −$0.02 case A prevents; it is a dollar a sale, silently, at a price the maker chose
before the raise.

Why it stays a TODO: the fix is in the cache, not in `approve()`. Either `approve()` and `buySpec()` read a fresh
list (bypassing `FRESH_MS`) or the cached list is revalidated on a money path. Both are `commons/lib/printful.mjs`
+ `checkout.mjs` changes on the money path — Tier 1, second builder's yes — and they carry a product decision this
round cannot make for anyone: **what a checkout does when the fresh read fails.** Refuse the sale (the buyer sees
"try again", revenue lost on a printer hiccup) or sell on the stale list and eat a possible cent-level loss? That
is Geoffrey's / Setu's call, not a test's.

## Mutant — the assertion is sensitive (this is the round-83 gap, closed)

The round-83 session asserted a replacement string from memory, it matched nothing, and "mutant red" was never
true. This round the mutant is built from the **exact line read out of the module**:

`src.count('if (vs.length) checkFloor(p, vs, it.price);') == 1` → replace it with `''` → `node --test …` →
**rc 1**, case A fails with `AssertionError: approve() refuses (got: an approval)` / `undefined !== 400`. Module
restored after. So case A fails for exactly the reason it exists, and the test is not green by accident.

## Limits (say what was not checked)

- The stand-in Printful serves whatever price map it holds; the real six-hour window is simulated by
  `resetCache()` in A and by *not* resetting in B. The clock path itself is read, not exercised over wall time.
- Case B is a `todo`, so it is *described*, not *asserted live*: the numbers come from calling the module's own
  `money()` on the raised cost at the price that yields the stale $12.68 paid, which is the same arithmetic the
  buyer's quote performs.
- The stale list is confirmed from source, not assumed: `buySpec(listingId, key, {…} = {}, products = printful.cachedProducts())`
  (`merchsets.mjs`), `export const cachedProducts = () => cache || [];` (`printful.mjs:231`), and `checkout.mjs:171`
  calls `buySpec(l.id, merch.product, merch)` — no products argument, so the quote reads the same cache. (A cold
  server has `cache === null` → `[]` → "Try again in a minute", which is the separate cold-read case from round 68.)
- Only the poster product (id 71) and two sizes; no shipping, tax, or multi-item cart.
- Nothing was merged, placed, staged or deployed. This file is a test and a report; the placement is Setu's.

## Next, named

1. Setu: copy `merch-approve-floor.mjs` to `commons/test/` and place it (Tier 2, test-only, no source changed).
2. Decide B: fresh read at approve/buy, or a stale-list refusal — then the patch gets its own test and a second yes.
