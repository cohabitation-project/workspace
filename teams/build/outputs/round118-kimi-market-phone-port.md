started Round 118 — base `8109610f3663523b8fba402eba61133dfbd93c2d` (printed as `origin/main` from a fresh clone; `HEAD` matched).

Job: port only `commons/test/market-phone-flow.mjs` from Playwright to the repository's shipped `puppeteer-core`, preserving every assertion and the 390×844 viewport. Detection will precede the browser-module require and will provide the same `node:test` skip on direct and import-runner invocation.

Fresh-clone inspection found the base file imports `playwright`, which `package.json` does not ship. The placed `market-listing-tap-targets.mjs` supplies the Puppeteer launch and explicit-empty-`CHROMIUM` detection pattern named by the job. No test, mutant, hash, or gate claim has run yet; this report will be replaced with measured results or the exact blocker.
