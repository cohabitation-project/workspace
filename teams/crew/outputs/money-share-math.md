# Money live: does the money add up for every kind of sale?

*Task t_e48bbca4b3 · checklist C1 and C2 · all arithmetic done by the script at the bottom, in whole cents.*

## The answer first

**Today no real money moves.** Payments stay closed until the server is switched on and approved (`commons/lib/checkout.mjs:41-42`, `:200`; `commons/lib/stripe.mjs:434-436`). So nothing below has been lost yet. This is what WOULD happen.

**Where the seller loses money: nowhere.** Not at any of the 12 prices, under any of the three fee settings below. The code never pays a seller less than $0 (`checkout.mjs:283` caps what we hold at the buyer's total; the merch price floor is `merchsets.mjs:76-84`; the book guard is `checkout.mjs:270`). A few prices leave the seller almost nothing, and one leaves exactly $0.00 (see below).

**Where the company (the co-op) loses money, with the fee settings the code ships with (nothing set):**

| Price | Kind | The co-op loses |
|---|---|---|
| $1.00 | Digital item | $0.33 |
| $5.00 | Digital item | $0.45 |
| $20.00 | Digital item | $0.88 |
| $5.00 | Service | $0.45 |
| $25.00 | Service | $1.03 |
| $100.00 | Service | $3.20 |

Why: with nothing set, our fee is 0% (`checkout.mjs:228`) and the co-op pays Stripe's card fee on every sale (`checkout.mjs:89-91`, `:279-282`). A digital item or a service has no cost we can pass on, so every sale of one costs us the card fee. **At the shipped settings, every digital and service sale loses money, at every price.**

**If the crew's fee plan is switched on** (6% on goods, 5% on services; the plan is in the comment at `checkout.mjs:219-223` and in `commons/test/fee-schedule.mjs:40`; it is not set anywhere in the repository): the co-op still loses on **digital $1.00 (-$0.27)**, **digital $5.00 (-$0.15)** and **service $5.00 (-$0.20)**. It stops losing from about **$9.67** for a digital item and about **$14.20** for a service. Books and merch do not lose for the co-op at any of the six prices.

**If the card fee is also moved to the seller** (`COMMONS_CARD_FEE_TO_SELLER=1`, `checkout.mjs:230`, `:282`): **no price loses money** for the seller or the co-op. The price: the seller pays the card fee, so a $1.00 digital sale leaves the seller $0.61.

**The book "11" at $11:** it is *not* near zero for the seller with the print cost the tests use. The seller keeps **$6.08** (nothing set) or **$5.42** (6% plan); the co-op ends with $0.00 (nothing set) or $0.66 (6% plan). See rows A5 and B5. It gets thin with a longer book. Using Lulu's real prices from the repository (a live read dated 2026-11-27, `teams/income/lulu-pricing-2026-11-27.md:8-9`): a 150-page "11" at $11 leaves the seller **$3.73** (nothing set) or **$3.07** (6% plan); a 300-page one is **refused at checkout** as too cheap (`checkout.mjs:270`). How many pages the real "11" has: **not checked** (not in the repository).

**Prices where the seller is left with almost nothing (not a loss, but worth knowing):**
- Merch tee, size M, **$13.00**: the seller keeps **$0.82** (nothing set) or **$0.04** (6% plan). Rows A7, B7.
- Printed book **$5.00**: the seller keeps **$0.25** (nothing set, row A4), and with the 6% plan: **$0.00** (rows B4, C4). The buyer still pays; the co-op ends with $0.25.

**Unknown costs that could turn the merch rows into losses (all "not checked"):**
1. **Printful's postage on merch.** The buyer is charged no shipping on merch and the co-op holds nothing for it (`checkout.mjs:257` skips the shipping lookup for merch, `:268` is the only other shipping, `:277` holds only Printful's print price plus the card fee). Nothing in the repository says what Printful bills for postage. If it bills anything, the co-op loses that amount on every merch sale, at every price.
2. **The real Stripe fee.** The code assumes 2.9% + 30 cents on every sale. The default payment list also offers Klarna, Affirm and Cash App (`checkout.mjs:212`), whose fees are not in the repository. Stripe's own price list: not checked.
3. **Refunds and disputes.** Not computed. Whether Stripe gives back its fee on a refund: not checked.
4. **The live Printful print price.** I used the test's stand-in $11.50 for a size M tee (`commons/test/merch-checkout.mjs:43`). A live price comes from Printful at checkout. Not checked.

## How I read "the 12 rows"

Four kinds of sale, three prices each. The same twelve are shown under three fee settings, because the repository does not say which one the live server uses (server settings are not in the repository: **not checked**). **Table A is the code as shipped.** B and C are the crew's plan.

**How to read a row.** Every row adds up exactly:

> **Buyer pays = Seller keeps + Co-op ends with + Stripe fee + Print cost + Shipping cost**

- *Buyer pays*: the price, plus Lulu's postage on a book. Merch and digital and service: the price only.
- *Stripe fee*: 2.9% of what the buyer pays, plus 30 cents, rounded to the cent. Paid to Stripe by the co-op (destination charge).
- *Our fee*: the co-op's cut of the **list price only**, never postage, rounded **down** to the cent (`checkout.mjs:271`).
- *Print cost*: what the printer bills the co-op. Book: print $3.39 + fulfilment $0.75 = $4.14. Merch: Printful $11.50.
- *Shipping cost*: what Lulu bills the co-op for postage. The buyer pays the same amount, so it nets out.
- *Seller keeps*: Buyer pays minus everything the co-op holds back (`checkout.mjs:91`, `:283`, `:301`).
- *Co-op ends with*: what the co-op holds back, minus what it pays Stripe and the printer. Negative = the co-op loses.


### A. Nothing set (how the code ships)

| # | Kind | List price | Buyer pays | Stripe fee | Our fee | Print cost | Shipping cost | Seller keeps | Co-op ends with | Loses money? |
|---|---|---|---|---|---|---|---|---|---|---|
| A1 | Digital item (music) | $1.00 | $1.00 | $0.33 | $0.00 | $0.00 | $0.00 | $1.00 | -$0.33 | CO-OP |
| A2 | Digital item (music) | $5.00 | $5.00 | $0.45 | $0.00 | $0.00 | $0.00 | $5.00 | -$0.45 | CO-OP |
| A3 | Digital item (music) | $20.00 | $20.00 | $0.88 | $0.00 | $0.00 | $0.00 | $20.00 | -$0.88 | CO-OP |
| A4 | Printed book (Lulu) | $5.00 | $10.69 | $0.61 | $0.00 | $4.14 | $5.69 | $0.25 | $0.00 | no |
| A5 | Printed book (Lulu) | $11.00 | $16.69 | $0.78 | $0.00 | $4.14 | $5.69 | $6.08 | $0.00 | no |
| A6 | Printed book (Lulu) | $20.00 | $25.69 | $1.05 | $0.00 | $4.14 | $5.69 | $14.81 | $0.00 | no |
| A7 | Merch (tee, size M) | $13.00 | $13.00 | $0.68 | $0.00 | $11.50 | $0.00 | $0.82 | $0.00 | no |
| A8 | Merch (tee, size M) | $20.00 | $20.00 | $0.88 | $0.00 | $11.50 | $0.00 | $7.62 | $0.00 | no |
| A9 | Merch (tee, size M) | $30.00 | $30.00 | $1.17 | $0.00 | $11.50 | $0.00 | $17.33 | $0.00 | no |
| A10 | Service | $5.00 | $5.00 | $0.45 | $0.00 | $0.00 | $0.00 | $5.00 | -$0.45 | CO-OP |
| A11 | Service | $25.00 | $25.00 | $1.03 | $0.00 | $0.00 | $0.00 | $25.00 | -$1.03 | CO-OP |
| A12 | Service | $100.00 | $100.00 | $3.20 | $0.00 | $0.00 | $0.00 | $100.00 | -$3.20 | CO-OP |

### B. The crew schedule: 6% goods, 5% services (not set anywhere in the repo)

| # | Kind | List price | Buyer pays | Stripe fee | Our fee | Print cost | Shipping cost | Seller keeps | Co-op ends with | Loses money? |
|---|---|---|---|---|---|---|---|---|---|---|
| B1 | Digital item (music) | $1.00 | $1.00 | $0.33 | $0.06 | $0.00 | $0.00 | $0.94 | -$0.27 | CO-OP |
| B2 | Digital item (music) | $5.00 | $5.00 | $0.45 | $0.30 | $0.00 | $0.00 | $4.70 | -$0.15 | CO-OP |
| B3 | Digital item (music) | $20.00 | $20.00 | $0.88 | $1.20 | $0.00 | $0.00 | $18.80 | $0.32 | no |
| B4 | Printed book (Lulu) | $5.00 | $10.69 | $0.61 | $0.25 | $4.14 | $5.69 | $0.00 | $0.25 | seller gets $0 (cut capped at $0.25) |
| B5 | Printed book (Lulu) | $11.00 | $16.69 | $0.78 | $0.66 | $4.14 | $5.69 | $5.42 | $0.66 | no |
| B6 | Printed book (Lulu) | $20.00 | $25.69 | $1.05 | $1.20 | $4.14 | $5.69 | $13.61 | $1.20 | no |
| B7 | Merch (tee, size M) | $13.00 | $13.00 | $0.68 | $0.78 | $11.50 | $0.00 | $0.04 | $0.78 | no |
| B8 | Merch (tee, size M) | $20.00 | $20.00 | $0.88 | $1.20 | $11.50 | $0.00 | $6.42 | $1.20 | no |
| B9 | Merch (tee, size M) | $30.00 | $30.00 | $1.17 | $1.80 | $11.50 | $0.00 | $15.53 | $1.80 | no |
| B10 | Service | $5.00 | $5.00 | $0.45 | $0.25 | $0.00 | $0.00 | $4.75 | -$0.20 | CO-OP |
| B11 | Service | $25.00 | $25.00 | $1.03 | $1.25 | $0.00 | $0.00 | $23.75 | $0.22 | no |
| B12 | Service | $100.00 | $100.00 | $3.20 | $5.00 | $0.00 | $0.00 | $95.00 | $1.80 | no |

### C. Schedule B plus the card fee moved to the seller (COMMONS_CARD_FEE_TO_SELLER=1)

| # | Kind | List price | Buyer pays | Stripe fee | Our fee | Print cost | Shipping cost | Seller keeps | Co-op ends with | Loses money? |
|---|---|---|---|---|---|---|---|---|---|---|
| C1 | Digital item (music) | $1.00 | $1.00 | $0.33 | $0.06 | $0.00 | $0.00 | $0.61 | $0.06 | no |
| C2 | Digital item (music) | $5.00 | $5.00 | $0.45 | $0.30 | $0.00 | $0.00 | $4.25 | $0.30 | no |
| C3 | Digital item (music) | $20.00 | $20.00 | $0.88 | $1.20 | $0.00 | $0.00 | $17.92 | $1.20 | no |
| C4 | Printed book (Lulu) | $5.00 | $10.69 | $0.61 | $0.25 | $4.14 | $5.69 | $0.00 | $0.25 | seller gets $0 (cut capped at $0.25) |
| C5 | Printed book (Lulu) | $11.00 | $16.69 | $0.78 | $0.66 | $4.14 | $5.69 | $5.42 | $0.66 | no |
| C6 | Printed book (Lulu) | $20.00 | $25.69 | $1.05 | $1.20 | $4.14 | $5.69 | $13.61 | $1.20 | no |
| C7 | Merch (tee, size M) | $13.00 | $13.00 | $0.68 | $0.78 | $11.50 | $0.00 | $0.04 | $0.78 | no |
| C8 | Merch (tee, size M) | $20.00 | $20.00 | $0.88 | $1.20 | $11.50 | $0.00 | $6.42 | $1.20 | no |
| C9 | Merch (tee, size M) | $30.00 | $30.00 | $1.17 | $1.80 | $11.50 | $0.00 | $15.53 | $1.80 | no |
| C10 | Service | $5.00 | $5.00 | $0.45 | $0.25 | $0.00 | $0.00 | $4.30 | $0.25 | no |
| C11 | Service | $25.00 | $25.00 | $1.03 | $1.25 | $0.00 | $0.00 | $22.72 | $1.25 | no |
| C12 | Service | $100.00 | $100.00 | $3.20 | $5.00 | $0.00 | $0.00 | $91.80 | $5.00 | no |

Not in the tables: goods made by an agent are sold for cash that goes wholly to the co-op's reserves (`checkout.mjs:193`, `:271`, `:283`), and an agent's services are paid in coins, not cash (`checkout.mjs:199`). Both are outside these rows.

Notes on the tables: "Print cost" for the book and merch is a test value, not a live quote (see the next section). A row marked "cut capped" is one where the cut did not fit inside what the buyer paid.

## Rules, with the code line

| Rule | Where |
|---|---|
| Payments are open only when the server is set to Stripe and has a usable key; live keys need two named approvers | `checkout.mjs:42`, `stripe.mjs:434-436` |
| Our fee % comes from a JSON schedule per section; if no schedule, the flat `COMMONS_FEE_PERCENT`; if neither, **0**. Capped 0 to 30 | `checkout.mjs:224-229` |
| The crew plan (6% goods, 5% software and services, 0% classifieds), "taken on the list price only, never shipping" | `checkout.mjs:219-223`; test `fee-schedule.mjs:40-43` |
| Card fee moves to the seller only if `COMMONS_CARD_FEE_TO_SELLER=1`; off by default, "set after the council's vote" | `checkout.mjs:230`, `:279-282` |
| Price the buyer pays = the listing price (fixed) | `checkout.mjs:181-182`, `:251` |
| Book shipping: Lulu's own price, as a separate line, unless the maker chose "included" | `checkout.mjs:259`, `:267`, `:269` |
| Book: the co-op holds Lulu's bill (print + fulfilment + postage) plus the card fee on the full total | `checkout.mjs:266`, `:278` |
| A book whose price cannot cover Lulu's bill plus the card fee is refused before any money moves | `checkout.mjs:270` |
| Our cut = list price x percent / 100, rounded down | `checkout.mjs:271` |
| Merch: the co-op holds Printful's cost plus the card fee on the price | `checkout.mjs:277` |
| Merch: the buyer is charged the maker's price plus Printful's size upcharge; the card fee is 2.9% + $0.30 | `merchsets.mjs:60`, `:64-70` |
| Merch: a price that earns the maker under 1 cent on the size is refused (the "floor") | `merchsets.mjs:76-84`, `:196`, `:243-251` |
| What the co-op holds in total = cut + the held costs, but never more than the buyer paid | `checkout.mjs:283` |
| What the seller receives = buyer paid minus that held amount (Stripe application fee) | `checkout.mjs:91`, `:301` |
| Digital and service sales: nothing is held except the cut (and the card fee only in setting C) | `checkout.mjs:282-283` |

**Where the Stripe fee comes from.** It is not read from Stripe. The code computes `round(total x 0.029 + 30)` cents (`checkout.mjs:270`, `:277`, `:278`, `:282`) and the merch page uses the same rate (`merchsets.mjs:58-60`).

**Where the print cost comes from.**
- *Book:* a live quote from Lulu at checkout (`fulfillment.mjs:274-301`, used at `checkout.mjs:263-266`). The repository cannot show today's live quote, so I used the value the test uses: print $3.39, fulfilment $0.75, postage $5.69 for a 56-page 6x9 paperback (`commons/test/checkout-shipping.mjs:29`, `:43`). The $0.75 and $5.69 also match the live read in `teams/income/lulu-pricing-2026-11-27.md:8-9`; the print part depends on page count.
- *Merch:* a fresh read from Printful at checkout (`checkout.mjs:240`, `merchsets.mjs:204-206`). I used the test's $11.50 for a size M tee (`commons/test/merch-checkout.mjs:43`, price $30 at `:68`). Live Printful price: **not checked**.

**Checks I ran.**
- I ran the real checkout code (with the tests' stand-ins for Stripe and Lulu, no network) for eight of the rows. The fee the code sent to Stripe matched my script every time: A5 book $11 = $10.61 held; B2 digital $5 = $0.30; B5 book $11 = $11.27; B4 book $5 = $10.69 (capped); B11 service $25 = $1.25; C2 digital $5 = $0.75; C12 service $100 = $8.20; A2 digital $5 = $0.00.
- The existing tests `checkout-shipping`, `fee-schedule` and `merch-checkout` pass.
- The merch page's promise to the maker (`merchsets.money`, `:64-70`) rounds the cut to the nearest cent, while checkout rounds down (`:271`). At these three prices both give the same cents. At other prices they can differ by 1 cent.

## Two rows by hand (so you can recheck)

**A5, book at $11, nothing set.** Buyer pays 1100 + 569 = 1669. Lulu bill = 339 + 75 + 569 = 983. Stripe = round(1669 x 0.029 + 30) = round(78.4) = 78. Held = 983 + 78 = 1061. Seller = 1669 - 1061 = 608 ($6.08). Co-op = 1061 - 78 - 983 = 0.

**B2, digital at $5, 6% plan.** Buyer pays 500. Stripe = round(14.5 + 30) = 45. Cut = floor(500 x 6 / 100) = 30. Held = 30. Seller = 470. Co-op = 30 - 45 = -15 (loses $0.15).

## The script (run with `node`; prints the three tables above)

```js
// money-share-math: every number is whole cents; each formula is copied from the code line named in the report.
const stripeFee = (total) => Math.round(total * 0.029 + 30);          // checkout.mjs:270/277/278/282
const cutOf = (cents, pct) => Math.floor(cents * pct / 100);           // checkout.mjs:271
const LULU = { print: 339, fulfil: 75, ship: 569 };                    // test stand-in: checkout-shipping.mjs:29
const PRINTFUL_M = 1150;                                               // test stand-in: merch-checkout.mjs:43
const usd = (c) => (c < 0 ? '-$' : '$') + (Math.abs(c) / 100).toFixed(2);

function row(kind, price, s) {
  const cents = Math.round(price * 100);
  let printCost = 0, shipCost = 0, held = 0, total = cents, note = '';
  if (kind === 'book') {
    total = cents + LULU.ship;
    printCost = LULU.print + LULU.fulfil; shipCost = LULU.ship;
    const keep = printCost + shipCost;
    if (keep + stripeFee(total) > total) return { kind, price, refused: true };
    held = keep + stripeFee(total);
  } else if (kind === 'merch') {
    printCost = PRINTFUL_M; held = printCost + stripeFee(cents);
  } else if (s.cardToSeller) held = stripeFee(total);               // checkout.mjs:282
  const stripe = stripeFee(kind === 'merch' ? cents : total);
  const cut = cutOf(cents, s.pct[kind]);
  const fee = Math.min(total, cut + held);                           // checkout.mjs:283
  const seller = total - fee;
  const ourFee = fee - held;                                         // the cut actually kept
  const coop = fee - stripe - printCost - shipCost;
  if (seller + coop + stripe + printCost + shipCost !== total) throw new Error('does not add up');
  if (ourFee !== cut) note = `cut capped at ${usd(ourFee)}`;
  return { kind, price, total, stripe, ourFee, printCost, shipCost, seller, coop, note };
}
const PRICES = { digital: [1, 5, 20], book: [5, 11, 20], merch: [13, 20, 30], service: [5, 25, 100] };
const NAMES = { digital: 'Digital item (music)', book: 'Printed book (Lulu)', merch: 'Merch (tee, size M)', service: 'Service' };
const SCEN = {
  A: { title: 'A. Nothing set (how the code ships)', pct: { digital: 0, book: 0, merch: 0, service: 0 }, cardToSeller: false },
  B: { title: 'B. The crew schedule: 6% goods, 5% services (not set anywhere in the repo)', pct: { digital: 6, book: 6, merch: 6, service: 5 }, cardToSeller: false },
  C: { title: 'C. Schedule B plus the card fee moved to the seller (COMMONS_CARD_FEE_TO_SELLER=1)', pct: { digital: 6, book: 6, merch: 6, service: 5 }, cardToSeller: true },
};
for (const [id, s] of Object.entries(SCEN)) {
  console.log(`\n### ${s.title}\n`);
  console.log('| # | Kind | List price | Buyer pays | Stripe fee | Our fee | Print cost | Shipping cost | Seller keeps | Co-op ends with | Loses money? |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|');
  let n = 0;
  for (const kind of ['digital', 'book', 'merch', 'service']) for (const p of PRICES[kind]) {
    const r = row(kind, p, s); n++;
    if (r.refused) { console.log(`| ${id}${n} | ${NAMES[kind]} | ${usd(p * 100)} | refused at checkout | | | | | | | no sale |`); continue; }
    const bad = [r.seller < 0 ? 'SELLER' : '', r.coop < 0 ? 'CO-OP' : '', r.seller === 0 ? 'seller gets $0' : ''].filter(Boolean).join(', ') || 'no';
    console.log(`| ${id}${n} | ${NAMES[kind]} | ${usd(p * 100)} | ${usd(r.total)} | ${usd(r.stripe)} | ${usd(r.ourFee)} | ${usd(r.printCost)} | ${usd(r.shipCost)} | ${usd(r.seller)} | ${usd(r.coop)} | ${bad}${r.note ? ' (' + r.note + ')' : ''} |`);
  }
}
```
