# Kimi — build round 90 — `/cohabi` page test

**COMPLETE — required statement finding: RED. Link crawl: all 53 same-origin links/assets returned 200.** This is a Tier-2 test candidate only; I changed no product source and made no staging, production, or live-economic claim.

## Exact source and candidate

- Fresh public clone: `https://github.com/cohabitation-project/workspace`
- Tested `HEAD` and `origin/main`: **`33cee07e7c4dfc57aae8049b344e4d77feca5732`**
- `npm ci`: exit **0**, once.
- Candidate: `teams/build/outputs/2026-11-29T15-18-13/cohabi-page.mjs`
- Candidate SHA-256: `69ec23ab1943635aadddd397213a2969edadb1a988cc771f628ff9b4d77d9b13`
- Raw evidence: `teams/build/outputs/2026-11-29T15-18-13/{baseline.tap,mutant.tap,site-main-links.tap,npm-ci.log,cohabi-source.txt,summary.json}`. The files retain this Node runtime's default **spec** rendering despite their `.tap` filenames; the pass/fail counts below come from its printed test summary, not a fabricated TAP conversion.

## Measured results

| Run | Exit | Tests | Result |
|---|---:|---:|---|
| `node --test <cohabi-page.mjs>` | 1 | **0 pass / 1 fail** | `/cohabi` returned HTML 200; all **53** same-origin `href`/`src` fetches ended at 200 after redirects; the required plain-statement assertion then failed. |
| Same test with `MUTANT_MISSING_LINK=1` | 1 | **0 pass / 1 fail** | The injected `/round90-mutant-missing-path` returned **404**, and the link assertion went red as intended. |
| `node --test commons/test/site-main-links.mjs` from repo root | 0 | **1 pass / 0 fail** | **511** same-origin links/assets checked. |

## Finding to fix in a separate product job

The visible `/cohabi` text at this commit does **not** contain the required plain statement **“Coins are not money.”** It says Cohabi Coin is not cooperative ownership, a wage, or an investment, and is not offered as a tradable cryptocurrency; those are different statements and the test does not treat them as equivalent. Per the job, I left the candidate red and did not fix `pages.mjs`.

The candidate deliberately checks links before asserting the statement, so the baseline log proves the link crawl and the mutant fails specifically on its 404 rather than merely repeating the wording failure.

Runner note: after the test logs and summary were saved, the sandbox emitted an npm-cache cleanup `EACCES`; the measured test-process exit codes above were already recorded. No real provider, staging, or production request was made.
