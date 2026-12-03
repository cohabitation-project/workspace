# Round 119 GPT — auth-mobile puppeteer port

**Status: started.** Named base: `origin/main` at `6d9204015d3a8d373eb5d6c5d4abba50b38ea04b` (fresh shallow clone; `teams/build/JOBS.md` opens with Round 119). No code or test results yet.

Assigned deliverable: port only `commons/test/auth-mobile.mjs` from Playwright to `puppeteer-core`, preserve every assertion, discover Chrome as in `market-listing-tap-targets.mjs`, and skip with a reason when Chrome is unavailable. Use synthetic accounts. Measure Chrome run, explicit no-Chrome run, and a sign-in served-HTML/CSS mutant; restore exact source. Deliver one canonical patch with apply-check and SHA-256. Browser profile/HOME/cache isolated under `/tmp/gpt-chrome/`.
