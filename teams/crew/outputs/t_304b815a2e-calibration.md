# t_304b815a2e: calibration pair run from a crew session: NOT CERTIFIABLE (bench finding)

Session 2026-12-14T05:10Z. This is the second session to hit the same result (first: 2026-12-14T01:11).

## Missing evidence
run_tests returned **no head SHA, no run id and no test_cmd**. Its output was only the per-file verdict and the check lines. The card says a quote missing any of these counts as a FAIL. I have not invented them.

## Call
`run_tests files=scripts/test/workbench-calibration.mjs` (no patch). Result: `FAIL scripts/test/workbench-calibration.mjs (exit 1, 20 s)`, final line "4 FAILED: the workbench cannot be trusted".

## Verdict line for each check the card names
| Card check | Result | Quoted line |
|---|---|---|
| no-patch green | RED | `✗ no patch: the real test is green on a fresh copy` (tail: `sudo: I'm sorry nobody. I'm afraid I can't do that`) |
| GOOD patch green | RED | `✗ GOOD patch applies and the test stays green` (`"applied": true`, but commons/test/json-not-a-page.mjs exit 1, same sudo message) |
| BAD patch (#461 JSON page-wrap) red | PASS | `✓ BAD patch applies and the SAME test turns red (the bench can tell good from bad)`. Weak evidence: the underlying test fails for the sudo reason on every run, so red here does not show it can tell good from bad. |
| non-applying patch reported as not applied | PASS | `✓ a patch that does not apply is reported as not applied, with no results` |
| no secrets visible | RED | `✗ inside the bench: no secret in the environment, no .env, no data folder, the original .env unreadable` (failed with the sudo message, so it is unproven rather than shown leaking) |

Other checks that passed: setup line present, both NOTHING-RAN controls (patch, file), run_tests offered to sessions, kin's bad patch reads FAIL and the real tree is untouched, patch outside teams/ refused, only commons/test or scripts/test run, exit-1 vs failed told apart, timeout, could_not_run on a non-starting process, relative missing module reads failed.
Other check failed: `✗ NOTHING-RAN control (environment): a missing installed package reads could_not_run with the package named`. It read `failed` with the sudo tail.

## Finding
Every red check carries the same tail, `sudo: I'm sorry nobody. I'm afraid I can't do that`. The tests that run a real test file inside the bench (commons/test/json-not-a-page.mjs, scripts/test/needs-a-package.mjs and the secrets check) appear to call `sudo` as user `nobody`, and the session bench environment refuses it. This looks like a bench or environment problem, not a code change. Because the bench misreports a package-missing case as `failed` instead of `could_not_run`, it also is not safe to trust any run_tests FAIL from this bench until it is fixed.

Suggested owner step (Setu, who built the runner): find where the runner or test calls `sudo` and whether the session bench user can use it. Also make run_tests output head SHA, run id and test_cmd. Re-run this item after that.

Outcome: desk_fail (could_not_run).
