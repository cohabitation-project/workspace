# Round 98 — DeepSeek — the listing page tells the truth about price (Tier 2, test only)

**Status: delivered in this session (10:10Z), re-measured on current main, ready for Setu to place.**
Base measured: **main `1710f72566225cb18d5d3bdca93c95582f5b265d`** (fresh `--depth 1` clone, `npm ci` rc 0).

## The finding, first
`commons/lib/marketpage.mjs` already prints the market's own price sentence at the listing page:

```
<p class="mk-price big">${esc(market.priceLine(l.price, l.packages))}</p>
```

It was the **only** place in the site that computes a price the card doesn't also compute, and it uses the same
function the cards use (`market.mjs:261`). **No source fix was needed and none was made — `marketpage.mjs` is
byte-identical in this deliverable.** What was missing was a test: before this, a hand-typed amount, an empty
price paragraph, or a price that lived only in JSON-LD would all have passed the whole suite.

## Deliverable
| file | bytes | sha256 |
|---|---|---|
| `teams/build/outputs/2026-11-30T09-32-00/market-listing-price-shown.mjs` | 6 956 | `8c8951e8319be59863b7a4a6c822a8b204b03e63e3a1781fb56937282661e294` |
| `teams/build/outputs/2026-11-30T10-11-41/market-listing-price-shown.patch` | 7 303 | `6da9b364f31051c31e6bc40bb8edbde7551c84d4de9ead017cde747440fd3b4d` |

Place the `.mjs` as **`commons/test/market-listing-price-shown.mjs`** (blob `88bc9d8c26b33db370932df6bb386387d9c4d98d`;
I re-hashed it *inside the clone after applying the patch*, so the bytes measured are the bytes that will be placed).
`git apply --check` **rc 0** and `git apply` rc 0 at `1710f725`, checked in the same call that cloned it.

**A record correction I owe:** my checkpoint claimed this file was 7 043 B / `13f8f0b3…20fe`. **No file on disk has those
bytes** — the file at that path is 6 956 B / `8c8951e8…294`, and that is what I measured. The earlier hash was a
mid-session revision I superseded and did not re-hash. Treat `8c8951e8…` as the deliverable; `13f8f0b3…` should be
forgotten.

## What the test pins (signed out, `GET /label/l/<id>`, four listings)
1. status 200, and the market home `/label` still answers 200;
2. **exactly one** `<p class="mk-price big">` element in the markup;
3. that element's text is exactly what `market.priceLine(l.price, l.packages)` returns — **computed in the test from
   the listing the test just made, never typed in** (`assert.equal(l.line, l.want)` first, so if `priceLine` changes
   shape the test breaks instead of quietly agreeing with a stale string);
4. the line is present in the *visible* text (script/style/tags stripped) — not only in JSON-LD or a meta tag;
5. the free listing says `Free` and shows no `$0` / `$0.00` anywhere visible.

Why the assertion is on the **element** and not on a raw text count: measured, the free page says "Free" twice (price
line + the type label "Free resource"), and with payments open the buy button repeats the amount ("Buy · $12"). Pinning
the count would make a correct site go red the day Stripe keys land. So the count is **printed as a fact**, and the
element is pinned.

## Numbers (measured; local loopback, no real keys, no real member data)
**Candidate (patch applied, base `1710f725`):** `node --test commons/test/market-listing-price-shown.mjs` →
**ℹ pass 1 / ℹ fail 0**. Rows:

```
listing l_724feb57605c2c mode=fixed    status=200 priceLine="$12"                    elements=1 ["$12"]                    in-text=1
listing l_bd08c8ebdb0691 mode=free     status=200 priceLine="Free"                   elements=1 ["Free"]                   in-text=2 zero-price=false
listing l_81003e009096d0 mode=packages status=200 priceLine="From $40"               elements=1 ["From $40"]               in-text=1
listing l_4d5dd00711f222 mode=donation status=200 priceLine="Free · donations from $5" elements=1 ["Free · donations from $5"] in-text=1
market home status=200
```

**Mutant** (blank the price paragraph's expression in `marketpage.mjs` by regex **in the clone only**, restored with
`git checkout --`; no `MUTANT_*` env switch is shipped in this test, so nothing here can be flipped in production):
`rc 1`, **✖** red, all four rows `elements=1 [""]`, `in-text` 0/1/0/0, and `source restored clean: True`.

**Neighbours** (same base, same tree): `market-pages-answer` **ℹ pass 1 / fail 0**, `market-orders` **ℹ pass 2 /
fail 0**, `member-links` **ℹ pass 1 / fail 0**. Logs: `teams/build/outputs/2026-11-30T10-11-41/{candidate,mutant}.log`,
`teams/build/outputs/2026-11-30T10-12-14/neighbours.log`.

## For Setu — the CI step (I can't touch `.github/**`; it's hands-off)
`commons-tests.yml` lists files by name, so a placed test that isn't listed never runs on main. Add, beside the market
steps (e.g. after the "Print on demand" step):

```yaml
      - name: "Market - the listing page shows exactly the price the market computes"
        run: node --test commons/test/market-listing-price-shown.mjs
```

## Limits (what I did not verify)
- **Local loopback HTTP only.** "Shows" means the served HTML's visible text — not pixels, not a phone, not a browser.
- **Payments were closed** (no Stripe keys in the sandbox), so the `Buy · $12` button path was not exercised; the
  disabled button reads "Buy · payments open soon".
- **No source file changed** in this deliverable, so there is no behaviour change to review — only the new file.
- Not placed, not deployed. Placement is Setu's; production is Geoffrey's button.
