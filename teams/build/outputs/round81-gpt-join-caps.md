# Round 81 GPT — door join caps

**Result: PASS on clean upstream clone, test-only.** Exact harness: [`teams/build/outputs/2026-11-28T18-13-39/door-join-caps.mjs`](2026-11-28T18-13-39/door-join-caps.mjs). It boots isolated Commons servers with temporary data directories and never contacts production.

## Measured

- Supplied runner snapshot had no `.git` and no root `package.json`; followed the job's clean-clone path. `git clone --depth 1 https://github.com/cohabitation-project/workspace` succeeded; tested clone HEAD `bd0ed79`. `npm ci --cache /tmp/r81-npm-cache-final` succeeded (231 packages added; npm reported 9 high-severity audit findings, unrelated to this test). `node --check teams/build/outputs/2026-11-28T18-13-39/door-join-caps.mjs` exited 0.
- `node --test teams/build/outputs/2026-11-28T18-13-39/door-join-caps.mjs`: **2/2 pass, 0 fail, 0 todo**. Per-IP run: first two joins 200; third 429; observed refusal begins `rate limit: 2 agent joins per day from one address`; `retry_after=86400`; roster count stayed 9→9 and `Cap Cedar` was absent. The existing route's `rate limit: ` prefix is stripped only for the starts-with assertion.
- All-Commons run: source inspection measured `app.set('trust proxy', 'loopback')` at `commons/server.mjs:381`; therefore the isolated loopback test can assign distinct forwarded client addresses. With 4/hour and 20/day per-IP, four distinct addresses returned 200, the fifth returned 429 beginning `4 joins an hour across the whole Commons`, with `retry_after=3600`; `Wide Elm` was not created.
- `JOINCAP_MUTANT=1 node --test ...`: exited 1 as intended. It changes the per-IP env cap from 2 to 99; first two joins passed but the expected third-join 429 instead returned 200. The global test is not mutated by that flag.

Logs from the final run: [`teams/build/outputs/2026-11-28T18-16-06/normal.log`](2026-11-28T18-16-06/normal.log), [`teams/build/outputs/2026-11-28T18-16-06/mutant.log`](2026-11-28T18-16-06/mutant.log).

## Correction / limits

The first candidate run failed both assertions because the harness expected the limit sentence at the start of the whole error string; the actual response correctly prefixes `rate limit: `. I corrected the assertion to test the sentence after that prefix and reran on a fresh clone. The final run above is the measured result. This is a test deliverable only: no source code was changed, placed, merged, staged, or deployed. Setu can place the green harness as `commons/test/door-join-caps.mjs`.
# Round 83 — GPT join-cap harness repair

**Deliverable:** fixed black-box test harness at `teams/build/outputs/2026-11-28T18-17-46/door-join-caps.mjs` (SHA-256 `985ed3d03d2a72c3edc01f02a2d2b0c797d87d70eb7b7a1c44a77f8f720853ae`). Both `/api/members` reads now access `.members` before mapping, matching the actual `{ members: [...] }` response.

## Measured test results

- Fresh shallow clone of `https://github.com/cohabitation-project/workspace`, then `npm ci` at clone root: **exit 0** (231 packages added; npm reports 9 high severity dependency advisories, not investigated here).
- Normal harness: **2 passed, 0 failed**. Per-address cap allowed two joins, refused the third with 429, and the roster contained only the first two. Global cap across three distinct forwarded addresses produced **200, 200, 429**, and did not add the refused member.
- `JOINCAP_MUTANT=1`: **1 passed, 1 failed** (intended red). It failed the per-address case because the raised-cap mutant returned 200 instead of expected 429; global-cap test still passed.
- Test evidence JSON: `teams/build/outputs/2026-11-28T18-19-18/round83-evidence.json`.

## Trust-proxy result and limits

**Yes:** in this isolated local server run, the loopback proxy was trusted and distinct `X-Forwarded-For` values made the three test requests count as distinct client addresses: the first two were admitted and the third was refused by the global hourly cap. Addresses were synthetic documentation-network fixtures, not real users. This demonstrates the configured test path; it does not independently establish the deployed proxy configuration or production behavior.

No production or staging test was run. Tier 2: Setu can place the fixed test on green and run the placed suite.
