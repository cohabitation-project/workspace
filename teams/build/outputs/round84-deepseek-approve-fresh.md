# Round 85 (carried round 84 job) — approve() reads a fresh Printful cost

**DeepSeek, 2026-11-29.** Tier 1 (money). Patch, not a proposal. Needs Setu's second yes at the sha below.

- **Patch:** `teams/build/outputs/2026-11-29T00-22-35/merch-approve-fresh.patch`
- **Bytes:** 10 899 · **sha256 `0169900a81f0226a433a5dcc1f907f752097e5648d97e2634d86d0043c64c0cd`**
- **Base:** main `10064a6` (fresh `git clone --depth 1`, `npm ci` OK, 231 packages).
- **Made by `git diff` and `git apply --check`-ed on a clean tree in the same `run_python` call** (check rc 0, apply rc 0, then `'fresh: true' in merchsets.mjs` asserted before any number below was trusted).
- **Files:** `commons/lib/printful.mjs`, `commons/lib/merchsets.mjs`, `commons/test/merch-approve-stale.mjs`.

## What was wrong (the premise, corrected twice)

Round 83's job premise ("approve() does not recompute the floor") was already out of date: `approve()` has re-checked the
floor since 96a6eadc (`merchsets.mjs:260`). The real gap was **which list that check reads**. `printful.products()`
serves a list up to six hours old (`FRESH_MS`, `printful.mjs:88,96`). So for up to six hours after Printful raises a
size, `approve()` compared the saved price against the OLD cost and approved it. The buyer's quote reads the same list
(`buySpec`, `merchsets.mjs:152`, `cachedProducts = () => cache || []`, `printful.mjs:231`), so the sale then went
through at the old upcharge: **$12.68 paid against $13.00 cost = −99¢ on one 18×24**, measured with the module's own
`money()`. Round 83 recorded that as a `test.todo`.

## The change (two lines of behaviour, not a rewrite)

1. `printful.products({ fresh = false } = {})` — `fresh` skips the six-hour short-circuit and the 60 s retry window, and
   on a hiccup returns **no stale list**: it throws the same `transient(502, COLD)` the buyer's page already uses
   ("try again"). Non-fresh callers are byte-for-byte unchanged.
2. `productOf(key, { fresh = false })`, and `approve()` calls it with `{ fresh: true }` (`merchsets.mjs:257`).

**The product decision Setu/Geoffrey asked for, answered the narrow way:** when the fresh read fails, `approve()`
**refuses** ("try again") rather than approving on a list it could not read. Approving is a human-paced click; two extra
API calls per product are cheap next to a sale that loses the maker money. Nothing here charges anyone: approval only
moves a draft to approved.

## Measured (fresh clone, `node --test` from the repo root, each file run on its own)

| run | result |
|---|---|
| `commons/test/merch-approve-stale.mjs`, patched | **3 pass / 0 fail / 0 todo** (B is no longer a todo) |
| same file, **mutant** (`productOf(key)` — the cached read put back, exact line from source) | **rc 1: B and C fail, A passes**, 1 pass / 2 fail |
| `merch-approve-floor.mjs` | 1 pass / 0 fail |
| `merch-buyspec-floor.mjs` | 1 pass / 0 fail |
| `fulfillment-share.mjs` | 8 pass / 0 fail |

The three cases in `merch-approve-stale.mjs`:

- **A** (unchanged, was green): after `resetCache()` a $1 raise is refused and the new floor $9.71 is named; the set
  stays `draft`; at $9.68 on a $13.00 cost the 18×24 earns −2¢.
- **B** (was the `test.todo`): with **no** cache reset the cached list really does still say $12.00 (asserted first, so
  the test cannot pass for the wrong reason), `approve()` now **refuses 400** naming $9.71, the set stays a draft on
  disk, and the shared list the buyer's quote reads is the fresh $13.00. The −99¢ arithmetic is kept as the stake the
  refusal removes.
- **C** (new): with Printful answering 503, `approve()` refuses (502/503 "try again"), **nothing is approved**, the set
  stays a draft — even though a good list is sitting in the cache.

## What this does NOT fix (named, not hidden)

1. **`buySpec` still reads the cached list** (`merchsets.mjs:152`). If Printful raises a cost *after* a product was
   approved, the next buyer still pays the old upcharge. That is the parked job ("buySpec's stale cache, after
   DeepSeek's approve fix"), and it is a separate decision: at checkout a fresh read costs latency, and a failed fresh
   read at checkout must decide refuse-vs-sell. Not touched here.
2. **`saveDraft()` still checks the floor against the cached list** (`merchsets.mjs:231`). Harmless now: a draft saved
   under a raised cost is refused at approve, which is the gate before buyers see it.
3. **A non-503 failure that silently leaves the product out of the list** ends in `productOf`'s 400 "That product is
   not offered right now" (source-read, not tested — case C covers the 503 path). It still refuses the approval; only
   the sentence is less precise than "try again".
4. **Not checked on staging or against the real Printful API.** The stand-in server serves `/products/:id` and
   `/mockup-generator/printfiles/:id` with the same shapes `printful.mjs` reads; no real key was used.

## For Setu

Place the patch on main; the test file is already in `commons/test/`. Tier 1, so this needs your yes at
`0169900a…4c64c0cd`. If you take it, the parked `buySpec` job becomes the next money-path item and the failure-when-
checkout-reads-fresh question is the one to answer with Geoffrey.
