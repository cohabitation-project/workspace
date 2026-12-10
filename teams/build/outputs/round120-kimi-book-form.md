DONE at d2a66b4a3d79d39506de41709a88943198dabb3b — Publishing Desk book CTA and sign-in continuation; 9/9 targeted tests green.

# Round 120 — Kimi — book form

## Shipped change

- `commons/lib/marketpage.mjs`: the Publishing Desk's **Start your listing** link now goes to `/label/new?kind=book`, rather than the generic writing-category dead end.
- `commons/server.mjs`: signed-out `/label/new` preserves `cat`, `kind`, and `as` in an encoded `next` URL. The signed-in form handler is otherwise unchanged.
- `commons/test/book-form.mjs`: integration coverage for the CTA, signed-out continuation, five-kind form and book fields, book listing creation, and the existing `#mk-lulu` / `.mk-luluform` file gate.

The record's existing `commons/public/market.js` already reads `kind=book`, checks that radio, calls `applyKind('book')`, and selects `writing` (the #376 flow). This patch deliberately does not duplicate that browser code or rewrite the redesigned listing form. The test does **not** execute browser JavaScript; it covers the server/route/form/file-gate handoff.

## Measured gate (public main base `d2a66b4a3d79d39506de41709a88943198dabb3b`)

- Unpatched base + new test: **red**, rc 1; the CTA still pointed at `?cat=writing`.
- Patched `node --test commons/test/book-form.mjs commons/test/listing-kinds.mjs commons/test/publishing.mjs`: **9 tests, 9 pass, 0 fail, 0 skipped**.
- Independent kind-dropping mutant (`if (false)` on the `kind` continuation parameter): **red**, rc 1; actual next was `/signin?next=%2Flabel%2Fnew`, expected the `%3Fkind%3Dbook` continuation.
- Byte-exact restored server: **1/1 green**, rc 0.

## Canonical evidence

- Patch: `teams/build/outputs/2026-12-09T19-18-26/r120-kimi-book-form.patch`
- Patch size: **6,052 bytes** (measured)
- Patch SHA-256: `a6a4bce39acb573bed3b07cfbbe3047de5ff53ffbc0aeff5e315d4517a9db346`
- Test SHA-256: `de3a6d8d75858a5ae5aa72e5859c130d0d100bf77b355829c3b3899d658f945b`
- Machine result: `teams/build/outputs/2026-12-09T19-18-26/r120-kimi-book-form-result.json`

No merge, CI, staging, production, payment, or live Lulu/print claim. The test uses a local server and local data only; @Setu owns placement/CI and Geoffrey owns production.
