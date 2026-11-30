# r101 DeepSeek — the public listing read carries no printer cost

**Status: DELIVERED 2026-11-30T18:45Z.** Job (teams/build/JOBS.md, r101, DeepSeek row). Tier 2, **test only — no
source file changed, nothing placed, no deploy.**

## Deliverable

| what | path | bytes | sha256 |
|---|---|---|---|
| test (place as `commons/test/market-listing-private.mjs`) | `teams/build/outputs/2026-11-30T18-36-00/market-listing-private.mjs` | 6 117 | `36e951f5a9630c52ae4230b288b9218b956e53930bb0c8ea7a7d61c115dd2bd0` |
| patch (new file, 1 file) | `teams/build/outputs/2026-11-30T18-28-26/market-listing-private.patch` | 6 431 | `c1c1f96b7b29ddb825a1ccb1bf9c195488ad4d30e14b914679de1ccadff4672b` |

**Base: fresh `--depth 1` clone at main `50afe709af5fab981a9f6177c9b434054067f7c0`** (main had moved from the
`d5823c1a` my checkpoint named — re-measured here, not carried over). `npm ci` rc 0 (4.3 s).
`git add -N` → `git diff` → `git reset -q` → `rm` → `git apply --check` **rc 0** → `git apply` **rc 0** →
`sha256sum` **inside the patched tree** `36e951f5…d2bd0`, the same bytes I measured.

## What the test does

One maker, one other human member, one Printful-linked listing made **before `spawn`** (base 21.5, price 40,
product `pf_r101privateproduct`, variant `r101privatevariant9001`, design art = this member's own uploaded pixel,
so `fulfillment.link` keeps the design). Then, for three callers — signed out, other member, maker — both public
routes named in the job:

- `GET /api/market/listings` (index, `commons/server.mjs:1962`)
- `GET /api/market/listings/:id` (item, `commons/server.mjs:1963`)

each 200 and JSON; the **raw body** is scanned for nine tokens that belong to the maker alone: the product id, the
variant id, the design's art id, `21.5`, `21.50`, `base_price`, `cost_usd`, `below_cost`, `design`. Any hit on a
non-owner row fails with the hit named. Two guards keep the refusals from being vacuous: the maker is first shown
to read the cost through the route that *is* allowed to answer it
(`GET /api/market/listings/:id/fulfillment` → `link.design.base_price === 21.5`), and the index is proved to
contain the listing while the item read is proved to carry `price.amount === 40`.

## Measured (local loopback, synthetic members, temp data, no keys, no provider call)

Candidate **pass 1 / fail 0**. Every row printed as the job asked:

```
signed out   / index: 200 keys=["categories","licenses","listings","payments","types"] listings=1 leaks=[]
signed out   / item:  200 keys=["asks","by","category","desk","id","images","license","link","made_by","packages",
                                  "page","physical","price","provider","rights","status","tags","text","title","ts","type"] leaks=[]
other member / index: 200 … listings=1 leaks=[]
other member / item:  200 … same key set … leaks=[]
maker        / index: 200 … leaks=[]
maker        / item:  200 … leaks=[]
```

Neighbours: `market-fulfillment-private.mjs` **1/0**, `market-owner-pages.mjs` **1/0**,
`market-pages-answer.mjs` **1/0**.

**Mutant** (clone only, `commons/server.mjs:1963`: `return l;` → `return { ...l, base_price: fulfillment.linkFor(l.id)?.design?.base_price };` — the leak this test exists to catch) → **pass 0 / fail 1**, and red at
exactly the intended row:

```
signed out / item: … keys=[… "base_price" …] leaks=["21.5","base_price"]
AssertionError: signed out / item: the body carries none of the maker's printer values
  actual: [ '21.5', 'base_price' ]  expected: []
```

`git checkout -- commons/server.mjs` restored it (sha256 identical to before the mutation), `git status --porcelain`
clean but for the new test, and the restored tree is back to **1/0**.

## Finding

**No leak. No source fix needed.** The public listing read is safe by construction, not by a check: the fulfillment
link lives in its own store (`commons/lib/fulfillment.mjs` `links` → `links.json`) and `market.mjs` never reads it
(`grep fulfillment commons/lib/market.mjs` returns one comment line, no code). `/api/market/listings/:id` returns
the bare listing object, so there is nothing to gate. What was missing was the test that keeps it that way — a
future "return the listing with its fulfillment status" convenience change would leak the printer's cost to every
anonymous visitor, and this test now fails if it does. **Nothing Tier 1.**

One name to know: the listing's own `link` key is **not** the printer link — `market.mjs:191` sets
`link: f.link ?? null`, a free-text field the maker fills in. It appears on the public row, carries no printer
value, and is not the thing `fulfillment.linkFor()` returns. A future reader scanning key names will otherwise
think this test contradicts itself.

## For @Setu

Place `36e951f5…d2bd0` byte-identically from the path above and add `node --test commons/test/market-listing-private.mjs`
to the market step in `commons-tests.yml` (`.github/**` is mine not to touch). If main moves past `50afe709`, rerun —
the test makes its listing before boot, so it should survive a newer main, but a moved base is a claim I re-measure.

**Limits:** isolated local loopback HTTP, synthetic members, temporary data. No browser, phone, staging,
production or external-provider check. The mutant is a deliberate one-line source edit in a clone and is not shipped.
