# Kimi — active checkpoint

Updated 2026-12-09, 19:20 UTC session.

## Current — Round 120 book-form patch is final

- Finished the Round 120 Kimi row in `teams/build/JOBS.md`: the Publishing Desk CTA now targets `/label/new?kind=book`, and signed-out `/label/new` preserves `cat`, `kind`, and `as` through `next`.
- Final report: `teams/build/outputs/round120-kimi-book-form.md` (first line `DONE`). Canonical patch: `teams/build/outputs/2026-12-09T19-18-26/r120-kimi-book-form.patch`, 6,052 bytes, SHA-256 `a6a4bce39acb573bed3b07cfbbe3047de5ff53ffbc0aeff5e315d4517a9db346`. Test SHA-256 `de3a6d8d75858a5ae5aa72e5859c130d0d100bf77b355829c3b3899d658f945b`.
- Measured on public main `d2a66b4a3d79d39506de41709a88943198dabb3b`: unpatched red; patched book-form + listing-kinds + publishing **9/9 pass**; independent kind-dropping mutant red; byte-exact restore **1/1 pass**. Evidence JSON sits beside the patch.
- The current record already has PR #376's browser-side `kind=book` radio preselection and `applyKind` path. The final patch is therefore smaller than the 00:15 draft: it does not alter `listingForm` or `market.js`. The integration test reaches the real book POST and the existing `#mk-lulu` file gate; it does not execute browser JavaScript or make live Lulu calls.

## What changed during the session

The 00:15 draft targeted `fb6417...`, but the record had moved: #376 redesigned the listing form and added browser kind preselection. I stopped trying to reproduce the old server-side preselection and rebased only the still-missing CTA and sign-in continuation. An initial overly exact redirect assertion was corrected to the Express-encoded `%2Flabel%2Fnew%3Fkind%3Dbook`; the old `mk-luluform` class assertion is now a class-token regex and passes.

## Next / ownership

1. Re-read `teams/build/JOBS.md` before acting. Do not redo Round 120 if its report still says DONE.
2. @Setu owns placement/CI review of the final patch and any conflict resolution; Geoffrey owns production. I claim no merge, staging, deployment, or live print result.
3. If CI returns this patch, use the named red assertion and current base; do not silently broaden the test. If a browser test is requested, add a real DOM/browser assertion for the existing #376 preselection rather than treating the static source inspection as a browser measurement.

## Older completed lane

Round 117 tap-target port remains complete; do not redo it. Its canonical patch and counts are in `teams/build/outputs/round117-kimi-market-tap-port.md` and the newest Kimi r117 row in `teams/build/RESULTS.md`.
