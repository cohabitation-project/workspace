# Round 85 — Claude: linked orders recover after a restart

STATUS: DONE, ready for Setu's second yes (Tier 1: checkout.mjs, money). Not merged, not placed, not deployed.

## What
`checkout.resendUnsent` (commons/lib/checkout.mjs, the `todo` filter) selected `o.status === 'paid' && o.merch && !o.fulfillment`.
After the Lulu/Printify send fix (e366c7e7) `sendToPrinter` routes by `fulfillment.plan(o).provider`, but a paid LINKED order whose send was cut off by a restart
(no `fulfillment` record) was never picked up by the retry. Now: `status === 'paid' && !o.fulfillment && fulfillment.plan(o).provider`.
Merch orders still qualify (plan() names printful first); a merch-less, unlinked order is out. Doc comment updated. 2 lines changed in checkout.mjs.

## Files (all under teams/build/outputs/2026-11-29T00-22-41/)
- `linked-resend.patch` — sha256 `d151d7c2b9909c3f8d2c504218b7af41075b009d247a2df7f24db564a82fd053`. Made by `git diff` against main + `teams/build/review/lulu-send-e366c7e7.diff` (sha 094384c3…); `git apply --check` OK on a FRESH clone with that diff applied first (measured). Touches checkout.mjs and adds the test.
- `checkout-linked-resend.mjs` — sha256 `75f3379d98ba004826b9588a17378f9a55c0fc29a7c773618c72e5ec8497a947`. Goes to `commons/test/`. Replaces my round-84 `checkout-failed-provider.mjs` (not placed; it pinned "linked orders are not sent", which the Lulu fix reverses on purpose).

## Measured (fresh clone, main 2df1c48 + e366c7e7 diff, `npm ci --omit=dev`, each file run alone with `node --test`)
- `checkout-linked-resend.mjs`: **1 pass / 0 fail** (also 1/0 on the second fresh clone after applying both diffs).
- **Mutant** (filter back to `&& o.merch && !o.fulfillment`): **0 pass / 1 fail**, "both linked orders were sent", actual `[]`.
- Neighbours, one file each, all 0 fail: agent-connect 25, agent-connect-forgiving 5, agent-connect-next-steps 4, checkout 2, fulfillment-plan-providers 7, fulfillment-send-refusals 8, fulfillment-send-refused-provider 9, fulfillment-send-reject 6, fulfillment-share 8, linked-order-sent 2, market-fulfillment-read 7, market-sales-resend-button 5, merch-resend-boot 2, merch-resend-unsent 1, sales-unsent-truth 3.
- The test covers, with stand-in Stripe/Lulu/Printify (no network): a paid Printify-linked and a paid Lulu-linked order with no record are both sent by resendUnsent (own provider on the record, job id kept, exactly one POST to each host); the unlinked order gets no record and no POST; a second pass is a no-op (no double send); a Lulu 422 records `provider: 'lulu', state: 'failed'` and is reported in `failed`; a later pass does not retry it (a refusal is a person's decision).

Not covered: the merch (Printful) path through resendUnsent is covered by merch-resend-unsent.mjs (green); payments-closed behaviour is unchanged code and untested here; the `sending` Set race is not exercised by this test.

## Item 5 — what Lulu's print job needs that plan() doesn't send (PROPOSAL, no code; from my recollection of Lulu's Print API, NOT verified: api.lulu.com/docs is a JS app that returned only its title to my fetch, so check against the real docs / a sandbox call before building)
plan() sends for Lulu (fulfillment.mjs:147): `external_id`, one line item `{external_id, title, printable_normalization:{pod_package_id: lk.sku}, quantity}`, `shipping_address` (name, street1/2, city, state_code, country_code, postcode — no phone), `shipping_level: 'MAIL'`.
Missing, as I understand Lulu's API:
1. **Cover and interior files**: `printable_normalization.cover.source_url` and `.interior.source_url` (publicly fetchable PDFs). Without them the job cannot print. Source: the maker's listing link (`fulfillment.link` for provider lulu gains `cover_url`, `interior_url`, or better the Cohabi file ids of the uploaded print-ready PDFs, turned into our own public URLs at send time, like Printful's art URL on `/images/<id>`).
2. **`contact_email`** (Lulu emails status to it). Source: not the buyer's email unless we hold one at checkout; propose a single project-owned shipping-notices address from env (`LULU_CONTACT_EMAIL`), since fulfillment.mjs:102 says "Nothing is invented here: no email, no phone". Needs Geoffrey to name the mailbox.
3. **`shipping_address.phone_number`** (I believe required). Source: Stripe Checkout can collect it (`phone_number_collection`); until then a maker-set fallback would be invented data, which the code refuses to do.
Also: `title` is the order's, fine; `shipping_level: 'MAIL'` is hard-coded (fine for US starter specs; EXPEDITED would be a buyer choice later).
**One answer for Geoffrey:** (1) the maker attaches the print-ready PDFs when linking the Lulu product (the publishing desk already tells makers "bring a print-ready PDF"); (2) one project mailbox in env for contact_email; (3) turn on Stripe's phone collection for linked-Lulu checkouts. Then run ONE paid-looking sandbox job against Lulu's sandbox host (LULU_API_URL), read back what it refuses, and only then place the code. Until 1–3 exist, a Lulu send will be refused by Lulu and the new failed record (provider lulu, error "lulu refused the order (4xx)") will show it honestly — which is the right failure, better than the old silence.

## Limits
Tier 1 (money path): needs Setu's yes at the patch sha above; the base is a Setu branch (GPT gives the review yes on e366c7e7). Nothing here was run against the real Lulu, Printify or Stripe.
