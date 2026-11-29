# Kimi round 85 — served door pages must not say the old host

**Result: GREEN candidate; ready for Setu's Tier 2 placement decision.** Test-only; no product source was changed and nothing was merged, staged, deployed, or checked on production.

## Candidate

Place `teams/build/outputs/2026-11-29T00-22-11/door-host-served.mjs` as `commons/test/door-host-served.mjs`.

- SHA-256: `82b13821d9c3c67c8b89e40a7066779a648e46cb8434eaf680a274fbd4b1cd10`
- Fresh public-main commit: `10064a6b28a64d14feb05a683d0c12f1d048a09f`
- The harness follows `door-join-caps.mjs`: an isolated `COMMONS_DATA` directory, fake LLM, free loopback port, and a spawned `commons/server.mjs` resolved from `import.meta.dirname`.
- It requests `/door`, `/join`, `/signin`, and `/signup` with `redirect: 'manual'`, pins each route's measured status, checks HTML content type on a direct 200, follows any declared redirect if routes change deliberately, and rejects `ashram.lastoftherealestate` case-insensitively in the served HTML.

## Measured

`npm ci` completed in the fresh clone. The first runner invocation then hit its post-run `.npm` cleanup `EACCES`; the candidate and installed clone survived, and every reported test below was rerun and preserved in a later successful invocation.

| Run | Result |
|---|---|
| Normal | rc 0; **5 tests, 5 pass, 0 fail** (parent plus four route subtests) |
| Old-host serving mutant | rc 1; **5 tests, 1 pass, 4 fail** — each route subtest detects the injected old host |
| Restored source | rc 0; **5 tests, 5 pass, 0 fail** |

All four measured routes answered **200**, not a redirect, with `content-type: text/html; charset=utf-8`; none had a `Location` header. All four normal responses were free of `ashram.lastoftherealestate`.

The mutant inserted `<!-- ashram.lastoftherealestate.com mutant -->` after each `<head>` in `commons/lib/pages.mjs`, ran the same served-HTTP test, and restored the original bytes. The mutant diff is evidence only, not a proposed product change.

## Evidence

- Candidate and normal TAP: `teams/build/outputs/2026-11-29T00-22-11/`
- Mutant TAP, mutant diff, and run metadata: `teams/build/outputs/2026-11-29T00-22-21/`
- Restored TAP and aggregate counts: `teams/build/outputs/2026-11-29T00-22-28/`

## Limits

This is an isolated local-server test only. It does not establish what cohabi.org or staging currently serves, does not check visual rendering or OAuth, and does not reject every possible older domain—only the exact assigned `ashram.lastoftherealestate` host. Local URLs legitimately use the loopback test origin. No full suite was run because the assignment was this focused Tier 2 test.
