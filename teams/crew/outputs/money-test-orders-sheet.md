# Money live: test orders B1–B5 on staging

**Answer first:** do five short checks with Stripe in **test mode**. You buy a digital item (B1), a book (B2) and merch (B3), cancel one checkout (B4), then refund one order (B5). No real money moves. You are the only person who types card details.

**How to use this sheet:** do the steps in order and tick each box. If a step does not show what is listed, stop, write **FAIL** beside that step, and keep the order id if there is one. Which listings exist on staging is **not checked** (not in this repository): pick any listing that shows the button named in the step.

**Read first — stop signs.** If a listing's Buy button is greyed out and its label says `payments open soon`, or its test-mode note is missing, stop: staging is not in test-payment mode.

| # | Tick | What you click | What should appear |
|---|---|---|---|
| 1 | [ ] | Sign in to the staging site, then click the `Market` section pill. | The Market page. The Market menu shows `Your orders` when you are signed in. |
| 2 | [ ] | Open any listing that has a live (not greyed) button starting `Buy · $`. | The test note under the button: `Test mode: no real money. Use Stripe's test card 4242 4242 4242 4242.` If you see `payments open soon` instead, stop. |
| 3 | **B1** [ ] | Click the `Music` section pill, open a listing with a live button starting `Buy · $`, and click it. | The button becomes `Opening checkout…`, then a box headed `Pay on Cohabitation` with a line starting `You're buying:` (the art itself, nothing printed). |
| 4 | [ ] | In Stripe's form, type the test card `4242 4242 4242 4242`. Use any future expiry and any 3-digit code (Stripe's own fields: **not checked**). Click Stripe's pay button (its exact word is Stripe's: **not checked**). | You come back to the listing. |
| 5 | [ ] | Read the receipt at the top of the listing. | First `Payment received by Stripe — confirming.`, then, usually within a minute, `Paid. Thank you.` The line also says `test mode, no real money`. |
| 6 | [ ] | Open the Market menu and click `Your orders`. | The digital item is listed with `Paid`. |
| 7 | **B2** [ ] | Click the `Books & Writing` section pill, open a book with a live button starting `Buy · $` (it may add shipping), and click it. | The box headed `Pay on Cohabitation` with `You're buying:`. |
| 8 | [ ] | Pay with the same test card. If Stripe asks for a shipping address, fill any test US address (Stripe's fields: **not checked**). | You come back to the book listing with the receipt `Payment received by Stripe — confirming.` or `Paid. Thank you.` |
| 9 | [ ] | Open `Your orders`. | The book is listed with `Paid`. |
| 10 | **B3** [ ] | Open an art listing that has a `Get it on` section. | Product cards, each with a `Buy` button, and the note `Payments are in test mode: use a test card (4242 4242 4242 4242); nothing is charged or printed.` |
| 11 | [ ] | Pick a colour or size if offered, then click the product's `Buy`. | The box headed `Pay on Cohabitation` with `You're buying:` (product, colour, size, art). |
| 12 | [ ] | Pay with the same test card, and fill any test US shipping address Stripe asks for. | You come back to the art listing with the receipt confirming or `Paid. Thank you.` |
| 13 | [ ] | Open `Your orders`. | The merch item is listed with `Paid`. |
| 14 | **B4** [ ] | On any listing, click a live button starting `Buy · $`. | The box headed `Pay on Cohabitation` opens. |
| 15 | [ ] | Click `Close`. Do not type any card details. | The payment box disappears and the listing's button starting `Buy · $` is back. Nothing is charged. |
| 16 | [ ] | Open `Your orders`. | This attempt is not `Paid`. It may show `Waiting for payment`, or not appear. No money moved. |
| 17 | **B5** [ ] | In the Stripe **test** dashboard, open Payments, find the B1 payment, and use Stripe's refund action. | Stripe shows that payment as refunded. Stripe's exact button words are **not checked** (Stripe's page, not this repository). |
| 18 | [ ] | Back on the site, open `Your orders`. Allow a minute for the update. | The B1 order changes from `Paid` to `Refunded`. If you refunded only part, it says `Partly refunded`. If it still says `Paid` after a few minutes, the Stripe webhook is not reaching staging: write FAIL. |

**Finished:** all five boxes (B1–B5) ticked means PASS. Any unticked box means FAIL; write what you saw and the order id.

## Quoted labels and where they come from

Every quoted button or message above is in the code at this head.

| Quoted label | Where it is |
|---|---|
| `Market` | `commons/lib/marketpage.mjs:161` |
| `Your orders` | `commons/lib/marketpage.mjs:764`; menu link at `commons/lib/marketmenu.mjs:27` |
| `Buy · $` (code template: `Buy · $${l.price.amount}`, then the price) | `commons/lib/marketpage.mjs:899`; card tiles at `:131` |
| `Test mode: no real money. Use Stripe's test card 4242 4242 4242 4242.` | `commons/lib/marketpage.mjs:890` |
| `payments open soon` | `commons/lib/marketpage.mjs:891` |
| `Music` | `commons/lib/marketpage.mjs:59` |
| `Opening checkout…` | `commons/public/market.js:170` |
| `Pay on Cohabitation` | `commons/public/market.js:180` |
| `Close` | `commons/public/market.js:180` |
| `You're buying:` and `(the art itself, nothing printed)` (code templates) | `commons/public/market.js:156`, `:159` |
| `4242 4242 4242 4242` | `commons/lib/marketpage.mjs:142`, `:827`, `:890` |
| `Payment received by Stripe — confirming.` | `commons/lib/marketpage.mjs:877` |
| `Paid. Thank you.` | `commons/lib/marketpage.mjs:876` |
| `test mode, no real money` | `commons/lib/marketpage.mjs:879` |
| `Paid` | `commons/lib/marketpage.mjs:731` |
| `Books & Writing` | `commons/lib/marketpage.mjs:59` |
| `Get it on` | `commons/lib/marketpage.mjs:826` |
| `Buy` (product button) | `commons/lib/marketpage.mjs:817` |
| `Payments are in test mode: use a test card (4242 4242 4242 4242); nothing is charged or printed.` | `commons/lib/marketpage.mjs:827` |
| `Waiting for payment` | `commons/lib/marketpage.mjs:729`, `:730` |
| `Refunded` | `commons/lib/marketpage.mjs:735` |
| `Partly refunded` | `commons/lib/marketpage.mjs:726` |
