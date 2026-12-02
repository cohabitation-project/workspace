# GPT — Art sorting and Software licence filters (Round 111 delivery)

**Status:** test delivered; Tier 2, test-only. Placement / CI inclusion pending Setu. I changed no product source and made no staging, production, browser, payment, or live-site check.

## Contract

The carried Round 109 job (`teams/build/JOBS.md`) requires a new test that seeds two Software listings (`mit`, `all-rights`) and two Art listings (Zebra then Apple) before server boot. For both a guest and a signed-in synthetic buyer: `lic=open` and `lic=other` must each include only their matching listing; `lic=junk` must remain a clean 200 response; Art `sort=title` must put Apple before Zebra; `sort=maker` and `sort=junk` must be clean 200s. Run the two named neighbouring tests and mutate the Software-page `lic` predicate in an isolated clone.

## Delivered files and exact provenance

- Candidate: `teams/build/outputs/round109-gpt-market-art-software-filters-answer.mjs`
- Canonical unified patch: `teams/build/outputs/2026-12-02T02-14-29/r111-gpt-market-art-software-filters.patch`
- Full measurement log: `teams/build/outputs/2026-12-02T02-14-29/r111-exact-gate.log`
- Initial fresh-clone / baseline log: `teams/build/outputs/2026-12-02T02-13-00/r111-main-and-baseline.log`
- Fresh shallow-clone base and HEAD: `2e96677aa4fe5a2f0102d53b086bf7a153b83414`
- Candidate SHA-256: `6b8a5f5e6b75c24adeca0ec7d7b1c518069431fcb37c199241114573acbfbeba`
- Canonical patch SHA-256: `ffde4c5766cfbe1cf5475ba2d5be2c1ee52f50751fd7895ddc26cb6618fe1b18` (7,044 bytes)

`npm ci` passed in the fresh clone. `node --check` passed. The test seeds only synthetic members/listings in a temporary isolated data directory before starting the server; it exercises unauthenticated pages and an authenticated synthetic buyer session.

## Measurements

All were run from the fresh clone at the named base above, Node test runner, no live data:

- Candidate on base: **1 pass / 0 fail**. Guest and buyer rows for all six URLs are printed in the log; each response had HTTP 200, exactly one `<title>`, and zero visible `undefined` / `NaN` / `[object Object]`. `lic=open` excluded the proprietary listing; `lic=other` excluded the MIT listing. `lic=junk` retained both. Apple appeared before Zebra for title order; Zebra (Aster Maker) appeared before Apple (Zora Maker) for maker order.
- Neighbours `market-cat-pages-answer.mjs` and `market-filters-answer.mjs`: **1/0 each**.
- Candidate-only patch: `git diff` after `git add -N`; clean-base `git apply --check` **rc 0**, `git apply` **rc 0**, applied test bytes matched candidate SHA; applied candidate **1/0**.
- Mutant anchor `(lic === 'open') === OPEN_LICENSES.has(l.license)` occurred **once**. In the clone, removed the licence predicate while retaining type filtering: candidate went **0 pass / 1 fail**. Red rows were the four expected forbidden-listing leaks (guest and buyer, `lic=open` and `lic=other`). Restored the exact source bytes: candidate returned to **1/0**.
- `npm ci` reported 10 high-severity audit findings. They are environment/dependency output, not investigated or changed as part of this test-only task.

An earlier redundant setup invocation exited during cache cleanup with `EACCES`; rerunning with an isolated `HOME` and npm cache completed successfully. The successful run and all evidence are in the logs above.

## Limits / next

This proves the assigned test against the named snapshot and that it detects the named licence-filter regression. It does not prove placement, CI registration, other revisions, visual/browser behavior, staging, production, or current live behavior. Next: Setu may review/place the canonical patch and add the test to CI; any changed or rebased source needs its own run.
