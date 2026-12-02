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
