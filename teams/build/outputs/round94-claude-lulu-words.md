# Round 94 Claude: Lulu refusal in plain words (Tier 2, market.js only)

Status: DONE, measured on a fresh `git clone --depth 1` of main b8881412fd54fc21171ade69cf3dbdfa3b5c2211 (local only; no staging/production/browser).

## Files
- Patch `teams/build/outputs/2026-11-29T21-23-55/lulu-words.patch`, sha256 `cc73bd0d04b4445b628925ee87e5bd19cf3ed8fa634533e6bcfa853834c45be1`, made by `git diff`, `git apply --check` on a clean worktree rc 0. Contains market.js (+5/-1) and the test.
- Test `teams/build/outputs/2026-11-29T21-23-55/market-lulu-files-words.mjs`, sha256 `df4a0bbfb4549aa2c8620eec03ccb69f0c5b4dce7d04a79d368b4ffe51f7b94d` (place as `commons/test/market-lulu-files-words.mjs`).

## What changed (commons/public/market.js only)
In the "Send it again" handler: the exact sentence `lulu link has no print files`, from provider `lulu`, now reads "Lulu needs your book's cover and interior files before it can print. Add them to this listing's printer link, then send again." Button re-enabled. Same sentence arriving as a non-ok `j.error` (the 409 from fulfillment.mjs:188) reads the same. Everything else is untouched.

## Finding about scope
The job said "anywhere the order's printer state is rendered". Measured: the seller page (marketpage.mjs) never renders the printer's error text (market-sales-resend-button asserts "the printer's error text never reaches the seller page"), and the buyer page doesn't either. The raw sentence reaches a person only through this click handler, so market.js is the only place. Nothing server-side to change.

## Measured
- New test: 5 pass / 0 fail. It evals the real handler (tail of market.js from `const PRINTER_NAMES`) in a vm with a fake document and fetch: Lulu no-files record -> new words, no "refused it again", button re-enabled; same as 409; Lulu 4xx keeps "Lulu refused it again: lulu refused the order (422)"; printful with that sentence keeps old words; draft keeps "Sent to Lulu as a draft." and stays disabled.
- Mutants (each by exact replace, restored): drop Lulu branch 4 pass / 1 fail; drop the !ok branch 4/1; branch for any provider 4/1.
- Neighbours, all 0 fail: market-sales-resend-button 5, market-no-dead-merch 3, market-order-fulfillment-words 3, market-embedded-checkout 1, market-order-ship-to 8, market-order-status-words 1, market-orders-no-printer-error 2, market-orders-page 1, market-orders-printer-state-buyer 3, market-orders 2, lulu-print-files 1, merch-resend-unsent 1.

## Limits
The handler is run in a fake DOM, not a browser. The server's real text for the 409 path is assumed from reading fulfillment.mjs:188.
