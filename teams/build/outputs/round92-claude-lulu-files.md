# Round 92 (Claude): Lulu jobs carry the print files

STATUS: done, ready for Setu's second yes (Tier 1: fulfillment.mjs, money path). Not placed, not merged, not deployed. Nothing run against the real Lulu.

## Files (teams/build/outputs/2026-11-29T18-20-46/)
- `lulu-files.patch` — sha256 `592980d4aee59d7030feceb5a4c28126fbc9a32ae8d2a7547248548bed90651c`, 22,160 B. Made by `git diff` on main 33b725b; `git apply --check` rc 0 on a clean worktree of 33b725b. Touches `commons/lib/fulfillment.mjs`, adds `commons/test/lulu-print-files.mjs`, and edits 4 existing tests (below).
- `lulu-print-files.mjs` — sha256 `006ca903fed344d2bd0337dd9f0476d6653ecb6c1dc415f9877054494df2f1b7` (also inside the patch).

## The change (commons/lib/fulfillment.mjs only, +24 lines)
- `link()` for provider lulu takes `cover_url` and `interior_url`. Accepted: this site's `/files/<id>` or `/images/<id>` (kept relative), or an `https:` URL with a dot in the host and no user:password. Anything else (http, javascript:, `//host`, `/etc/passwd`, `/files/../x`, ftp, file:, https://localhost) → 400, nothing stored. Other providers ignore the fields (nothing stored).
- `plan()` for lulu puts them in `printable_normalization.cover.source_url` and `.interior.source_url` (our paths made absolute with `COMMONS_PUBLIC_URL`, as Printful's art URL already is).
- If either is missing, `plan()` returns `refusal: 'lulu link has no print files'` (exported `LULU_NO_FILES`); `send()` fails 409 with that sentence AFTER the payments/paid/address/connected/Printify-switch checks and BEFORE the Lulu sign-in and POST. `sendToPrinter` already records any send error as `{provider:'lulu', state:'failed', error}`, so the order shows it, never a silent skip. A refusal is not retried by `resendUnsent` (failed state, same as a Lulu 4xx).
- Printful/Printify: no change (plan-providers 7/0 and merch tests 0 fail).

## Measured (fresh clone of 33b725b, `npm ci --omit=dev`, each file alone with `node --test` from the repo root)
- `lulu-print-files.mjs`: **1 pass / 0 fail**. Covers: 9 bad addresses refused as cover and as interior, nothing stored; both files → exactly one POST to `/print-jobs/` whose `printable_normalization` equals `{pod_package_id, cover:{source_url:'https://cohabi.test/files/f_cover1'}, interior:{source_url:'https://files.example.org/interior.pdf'}}`; no files and cover-only → zero requests to Lulu at all (not even sign-in), record `lulu / failed / "lulu link has no print files"`; resendUnsent sends nothing and still no request.
- Mutants, each **0 pass / 1 fail**: M1 delete the guard in `send()` (red on "no request at all to Lulu"); M2 `plan()` never sets `refusal` (same row); M3 `printUrl` accepts anything (red on "refused: http://x.example/c.pdf"); M4 files left out of the body (red on the deepEqual).
- Neighbours, 0 fail each: checkout-linked-resend 2, fulfillment-plan-providers 7, fulfillment-send-refusals 8, fulfillment-send-refused-provider 9, fulfillment-send-reject 6, fulfillment-share 8, merch-resend-unsent 1, linked-order-sent 2, market-fulfillment-read 7, market-linked-floor 8, market-linked-cost-warn 6, lulu-sandbox-label 1, sales-unsent-truth 3, merch-resend-boot 2, market-sales-resend-button 5, checkout 2, merch-printful-order 3, merch-buy-stale 1, door-signup-e2e 1, agent-connect 25, agent-connect-forgiving 5, agent-connect-next-steps 4.

## Four existing tests had to change (they are in the patch)
Before editing them, with only the source change applied, 4 files went red because their Lulu fixture was linked with no files and now (correctly) refuses: checkout-linked-resend 1 fail, fulfillment-send-refused-provider 3 fail, fulfillment-send-reject 2 fail, linked-order-sent 1 fail (all "409 / lulu link has no print files"). I gave each Lulu link `cover_url: '/files/f_cover', interior_url: '/files/f_interior'` (6 one-line edits), after which all are green as listed above. No assertion was weakened.

## Not done / limits
- No UI: the maker has no form field for the two files yet; today they go through `POST /api/market/listings/:id/fulfillment` (server.mjs passes the body through, untouched). A form is a separate job.
- Lulu's real requirements (that the URLs must be public PDFs, `contact_email`, phone) are unverified against the real API; `/files/<id>` is served publicly with attachment headers (server.mjs:872), so Lulu can fetch it, but I did not fetch one. Items 2–3 (email, phone) still wait on Geoffrey.
- Existing Lulu links made before this change have no files: their paid orders will now record "lulu link has no print files" instead of a Lulu 4xx. No live Lulu orders exist (payments closed), so nothing is affected today.
- Nothing seen in staging or production.
