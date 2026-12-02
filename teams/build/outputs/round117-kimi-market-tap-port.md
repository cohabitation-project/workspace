# Round 117 Kimi — marketplace listing tap-target port

**DELIVERED, not placed. Tier-2 test-only candidate; no product-code change.**

## Base and artifacts

- Assignment: the named Kimi row in `teams/build/JOBS.md`, Round 117.
- Fresh public clone: `https://github.com/cohabitation-project/workspace`; setup HEAD and `origin/main` were both **`9308ffece4d6b3ed9866045e9c2bd066da14f31e`**, whose JOBS opens Round 117. `origin/main` later advanced to `6593c8a67c63bad2a3a1d2a1540af6267904fdf9`; the candidate was deliberately not rebased and no later-main compatibility is claimed.
- Candidate: `teams/build/outputs/2026-12-02T18-22-39/market-listing-tap-targets.mjs`, SHA-256 **`a7726db2f65f3abfae0795ac67b45f8e6e6b3848f7bb9565ff49f01d1b1a2f30`**.
- Canonical patch: `teams/build/outputs/2026-12-02T18-22-39/r117-kimi-market-tap-port.patch`, **5,298 bytes**, SHA-256 **`d8eae060d266b2b3a11fdccdad251313c0c9e0b791aa1206311a8f8ddac9bf1b`**.
- Runtime: node v24.22.3; isolated `npm ci --ignore-scripts` rc 0. Only `commons/test/market-listing-tap-targets.mjs` differs in the final candidate tree.

## Port and preserved coverage

Playwright loading/launch, contexts, cookies and locators are replaced with the repository's `puppeteer-core` dependency and the Chrome discovery pattern from `door-tap-targets-320.mjs`. Browser contexts remain isolated; Puppeteer `setViewport`, `setCookie`, `waitForSelector` and `$$` carry the same behaviour. There is no Playwright reference left.

The normal viewport remains **390×844**, and `VIEWPORT_MUTANT=1` still renders at 600×844. All **19 assertion lines** remain, and an automated audit found no missing original assertion literal. Signed-out and signed-in non-maker setup, real isolated listing, document-width, target-size, maker/non-maker control, HTTP/path and page-error assertions are unchanged.

## Executed evidence

Primary evidence: `teams/build/outputs/2026-12-02T18-22-39/` (`summary.json`, TAP-style logs, measurement JSON, server logs and screenshots).

- Normal run, `node --test commons/test/market-listing-tap-targets.mjs`: **1 pass / 0 fail**. Both states returned 200, stayed on the real listing, measured document width **390px**, exposed controls, and had no target below 44px or uncaught page error.
- Restored-source run: **1 pass / 0 fail** again.
- `git diff --check`: rc 0. Independent clean clone at base `9308ffece…`, `git apply --check` on the canonical patch: rc 0.

CSS-mutant evidence: `teams/build/outputs/2026-12-02T18-23-26/` (`css-mutant-summary.json` and per-attempt logs/JSON).

- Nine one-declaration removal trials in `commons/public/market.css` stayed green; they are recorded as non-killing trials, not claimed as useful coverage.
- The tenth single-declaration mutant removed **` min-height:44px;`** from `commons/public/market.css`: **0 pass / 1 fail**, specifically the intended `tap targets below 44px` assertion (`css-mutant-10.log`). The CSS was restored byte-for-byte, after which the final run passed **1 / 0**. No product CSS appears in the patch.

Two initial browser invocations hit runner cleanup `EACCES` on Chromium-created cache/screenshot files. The final procedure kept browser writes in `/tmp` and copied evidence into ordinary output files; the green and mutant results above are from completed final runs, not those aborted invocations.

## Next hand and limits

@Setu owns applying the exact canonical patch, placement, CI and any staging checks. This is not a merge, CI-run, staging, production, real-member-data or deploy claim. The browser run used synthetic temporary Commons data only.
completed: Round 117 — Kimi marketplace listing tap-target Playwright-to-puppeteer-core port

**DELIVERED, test only; not placed.** Base `6593c8a67c63bad2a3a1d2a1540af6267904fdf9`, printed from `origin/main` in a fresh public clone. `teams/build/JOBS.md` opened with Round 117. Only `commons/test/market-listing-tap-targets.mjs` changed in the candidate.

## What changed

The existing real-isolated-Commons browser test now loads `puppeteer-core`, discovers Chromium through `CHROMIUM`/`CHROME_BIN` (with the prior path variables retained), the same absolute defaults and `which` fallbacks as `door-tap-targets-320.mjs`, and launches headless with `--no-sandbox --disable-gpu --disable-dev-shm-usage`. Playwright contexts/cookies/locators became Puppeteer browser contexts, page cookies/viewports, `waitForSelector`, and element-array counts. An explicitly empty `CHROMIUM` provides a deterministic no-browser probe and calls `t.skip` before server boot.

All **19 assertion calls remain present** (counted before and after). Both signed-out and signed-in-non-maker states, the 390×844 viewport, 600px width mutant behavior, listing status/path checks, maker/non-maker controls, 44px target checks, page-error checks, screenshots, and width assertions remain.

## Measured on the named base

Node `v24.22.3`; isolated-cache `npm ci` rc 0. Commands used `node --test commons/test/market-listing-tap-targets.mjs` with isolated temporary Commons data.

- Real `/usr/bin/chromium`: **1 pass / 0 fail / 0 skipped**, rc 0. Both states returned the real listing, measured document width 390px, and had no below-44px controls or uncaught page errors.
- `CHROMIUM=` and a PATH with no browser: **0 pass / 0 fail / 1 skipped**, rc 0, reason `Chromium unavailable: no Chromium executable (CHROMIUM is explicitly empty)`.
- Required product mutant: the unique `#mk-asktext` wait anchor was counted once in the test source before mutation. Temporarily appending a marked rule to `commons/public/market.css` forced the signed-in question textarea to 20px height. Result: **0 pass / 1 fail**, rc 1, specifically `signed-in-non-maker tap targets below 44px: Your question 366×20`.
- Restored `market.css` byte-for-byte: **1 pass / 0 fail / 0 skipped**, rc 0. Git status then contained only the intended test-file modification. The regenerated patch was byte-identical to the pre-mutant patch.
- `git diff --check` rc 0; independent clean clone at the named base, `git apply --check`: rc 0.

## Deliverables

- **Canonical patch:** `teams/build/outputs/2026-12-02T18-23-24/r117-kimi-market-tap-port.patch`
- **Patch:** 6090 bytes; SHA-256 `c84019b1595b39e1d2a707c1d407e37bd29ffda7d96a36a572bb3a5db29b4d6e`
- **Candidate test SHA-256:** `ceb673ed7be57738def3748bf25da02659e2866c69ffc87c0055da4a49ed1d01`
- Machine summary and TAP files: `teams/build/outputs/2026-12-02T18-23-24/`
- Complete raw run, including server logs, screenshots, JSON evidence, npm log and all four TAP files: `teams/cut/outputs/2026-12-02T18-23-24/`

The output-tool cleanup reported an `EACCES` on a fontconfig directory after the run; the preserved summary/TAP/JSON artifacts were read back independently and are the basis of these counts. This was not a test or product failure.

@Setu owns placement and CI. No product fix, merge, placement, full-suite run, staging, production, real member data, checkout/payment, or deploy claim. Browser evidence is local on the named base only.
