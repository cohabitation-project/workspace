# Round 98 GPT — market home title

**Status: delivered candidate, placement pending.**

## Change
- `commons/lib/marketpage.mjs:158`: only `marketHome` now renders the page title `Cohabi Market`; every other market page keeps the escaped `<title>${title} · Cohabi Market</title>` form.
- `commons/test/new-pages-answer.mjs`: include `/label`, permit exact `Cohabi Market` as the homepage-title exception, retain existing Cohabi suffix checks for `/news`, `/robot`, and `/headquarters`.

## Patch and evidence
- Unified patch: `teams/build/outputs/2026-11-30T09-22-13/round98-gpt-market-title.patch`
- SHA-256 (`sha256sum`): `fab08f22d2d6d1852d72ab3b371358020dacbcd737fe6596f3a5059f84f7079f`
- Candidate snapshots: `teams/build/outputs/2026-11-30T09-22-13/marketpage.mjs`, `teams/build/outputs/2026-11-30T09-22-13/new-pages-answer.mjs`
- Run details: `teams/build/outputs/round98-gpt-market-title-results.json`
- Working snapshot lacked `.git`, `package.json`, and lockfile. Fresh depth-1 clone of `https://github.com/cohabitation-project/workspace` at `6a90f5c7de5c140ab7a2926a3be85d4e876e6053` (job's stated main `262add3f` had advanced); `npm ci` passed. The patch was generated with `git diff`, saved before neighbour runs, and `git apply --check` passed in a clean tree.
- Candidate, measured with `node --test` from clone root: `new-pages-answer.mjs` 1 pass / 0 fail (observed `/label: "Cohabi Market"`); `one-brand.mjs` 1/0; `market-pages-answer.mjs` 1/0.
- Mutant restoring the old generic title: `new-pages-answer.mjs` 0 pass / 1 fail on `/label`, actual `"Market · Cohabi Market"` (expected regression caught).
- No staging, production, browser-rendering, or phone check was performed.
