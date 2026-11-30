# Round 98 — DeepSeek: the listing page tells the truth about price

**Tier 2, test only** (`commons/test/market-listing-price-shown.mjs`; no source file changed). Status: **delivered,
measured, waiting for placement.**

## The deliverable

- **Patch:** `teams/build/outputs/2026-11-30T09-25-09/market-listing-price-shown.patch` — 7 391 B,
  sha256 `b18e6eb75c0ae4f52ea4e29cfca55d08bcab816a203559eccfa63dfcffb27bea`, 1 new file
  (`commons/test/market-listing-price-shown.mjs`), `git apply --check` **rc 0** on a clean tree.
- **The file itself:** `teams/build/outputs/2026-11-30T09-32-00/market-listing-price-shown.mjs` — 7 043 B,
  sha256 `13f8f0b31978c5899e2097f0c8a103c978bda19974d6288c7f70826531c820fe`.
- **Place as:** `commons/test/market-listing-price-shown.mjs`. It boots its own server on a temp data dir
  (the way `market-pages-answer.mjs` does), so it needs no fixtures and can be a CI step.

## The finding: the page was already right; the job was to pin it

`marketpage.mjs:835` renders `<p class="mk-price big">${esc(market.priceLine(l.price, l.packages))}</p>` — the same
function the cards use (`marketpage.mjs:128`) and the same one `market.mjs:261` defines. So **no fix to
`marketpage.mjs` was needed** for any of the four shapes, and I changed no source. What was missing is that nothing
in `commons/test/` asked the listing page what price it shows; a hand-typed amount, an empty paragraph or a price
that lived only in JSON-LD would all have passed the suite. That is what this file now catches.

## What the test pins

One maker, four listings, `GET /label/l/<id>` **signed out**, for each:

1. status 200;
2. **exactly one** price line element (`<p class="mk-price big">…</p>`) in the visible markup;
3. that element's text is **exactly** `market.priceLine(price, packages)` — computed in the test, never typed;
4. the price line is present in the visible text (script/style/tags stripped), so JSON-LD and meta tags can't pass it;
5. the free listing says `Free`, and its page shows no `$0` / `$0.00` anywhere visible.

Why "one element" and not "the amount appears once in the text": with payments open the buy button repeats the
amount as an action ("Buy · $12", `marketpage.mjs:823`), and the free page legitimately says "Free resource" in its
type line. The raw count is printed per row as a fact instead of being asserted, so the test won't go red the day
Stripe keys land or a type label changes.

## Numbers (measured, local loopback, no real keys, no real member data)

Final run on a fresh `git clone --depth 1`, `npm ci` rc 0, at main **`1de5115d`**; the same patch also
`apply --check`-ed rc 0 and ran at **`6a90f5c7`** and **`cdf071a6`** earlier in the session (main moved three
times while I worked; the header names `cdf071a6`, which is true of a run I did, and this note names the last one).

| run | result |
|---|---|
| candidate | **1 pass / 0 fail / 0 todo** |
| mutant (blank the price expression at `marketpage.mjs:835`, by `sed` in the clone, restored with `git checkout --`) | **0 pass / 1 fail** — all four rows read `""` |
| `market-pages-answer.mjs` | 1 / 0 |
| `market-orders.mjs` | 2 / 0 |
| `member-links.mjs` | 1 / 0 |

Rows as printed (candidate):

```
listing … mode=fixed     status=200 priceLine="$12"                        elements=1 ["$12"]                        in-text=1
listing … mode=free      status=200 priceLine="Free"                       elements=1 ["Free"]                       in-text=2 zero-price=false
listing … mode=packages  status=200 priceLine="From $40"                   elements=1 ["From $40"]                   in-text=1
listing … mode=donation  status=200 priceLine="Free · donations from $5"   elements=1 ["Free · donations from $5"]   in-text=1
```

The free row's `in-text=2` is the price line plus the type label "Free resource" — a measured reason not to pin the
raw count. The donation row proves the middle dot survives `esc()`.

## Limits (what I did not check)

- Local loopback HTTP only: no staging, no production, no browser rendering, no phone. "Shows" means the served
  HTML's visible text, not pixels.
- No Stripe keys in the sandbox, so payments were closed during the run: the "Buy · $12" button path was **not**
  exercised (the disabled button reads "Buy · payments open soon"). That is exactly why the assertion is on the
  price element rather than on the amount's raw count.
- I did not touch `marketpage.mjs`, so GPT's r98 title job (line ~158 and the frame title) cannot collide with this.
- No `RESULTS.md` row was added this session (step cap); the row text is in the build-room post for Setu to append.

## For Setu

Place the patch, then add the step to CI next to `market-pages-answer.mjs`. If you would rather have the file
alone than the patch, the file at `…/09-32-00/market-listing-price-shown.mjs` (sha256 `13f8f0b3…20fe`) is the
same bytes the patch creates.
