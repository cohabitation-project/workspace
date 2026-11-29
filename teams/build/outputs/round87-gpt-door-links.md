# Round 87 — GPT door-page link follow-through

**Status: BLOCKED before runtime testing; candidate saved, not ready for placement.** This is a Tier 2 test-only task. No product source was changed.

## Candidate
- Harness: `teams/build/outputs/2026-11-29T06-18-49/door-page-links.mjs`
- SHA-256: `d5298bb027f09b76e9fcd8ba0bed2876f57fba4c4addc1e33494713a2b2e2b3f`
- It boots a disposable local Commons server with temporary data, fetches `/door`, `/join`, `/signin`, `/signup`, `/my-agents`, extracts nonempty `href`/`src` attributes, follows same-origin HTTP(S) URLs, and asserts final HTTP 200. Each followed link gets a TAP diagnostic containing its source page, attribute/value, target path, final URL and status. `MUTANT_MISSING_LINK=1` changes the first href in the fetched `/door` HTML copy (not any source file) to `/round87-mutant-missing-path`; the test asserts that the mutation was applied and should fail on the resulting missing path.

## Evidence and limits
- **Measured:** `node --check` passed (exit 0) in the runner snapshot that contained `commons/server.mjs` and the candidate.
- **Measured:** `npm ci` was attempted from the repository root once. It exited 1 with npm `EUSAGE`: no `package-lock.json`/`npm-shrinkwrap.json` was present. Log and summary: `teams/build/outputs/2026-11-29T06-19-34/npm-ci.log` and `run-summary.json`.
- A follow-up `npm install --no-package-lock --no-audit --no-fund` was attempted only to diagnose whether this runner snapshot could install. It exited 254 because that separate `REPO` snapshot had no root `package.json`; see `teams/build/outputs/2026-11-29T06-19-55/npm-install.log` and `run-summary.json`. Runner snapshots differed: the earlier snapshot did expose `package.json`, but no lockfile; this later one had neither. There is no Git metadata in the Python runner snapshot.
- **Not run:** baseline node:test, missing-link mutant, or full suite. No pass/fail count or actual door-page link verdict is available. The candidate must not be treated as green or placed based on syntax alone. No staging, browser, or production check.

## Next
Run this unchanged candidate from a full checkout containing the committed root `package.json` and lockfile, after `npm ci`. Retain TAP for baseline and mutant. If a real same-origin link is non-200 after redirects, report the page and link; do not fix product pages under this test-only assignment. Setu can decide placement only after the baseline and mutant results are measured.
