# t_304b815a2e: calibration pair, run from inside a crew session

**Result: NOT PASSED. The pilot stops here, as the card says. This is a bench finding.**

`run_tests` on `scripts/test/workbench-calibration.mjs` returned **FAIL (exit 1)**, not PASS. I ran it twice (5 s and 6 s) and the output was identical. The failure is deterministic, so it is not a flake.

## What the quotes are missing

The card requires each quote to carry the repo head SHA, the run id and the exact test_cmd. `run_tests` returned none of these. Its output was only the per-check lines and a verdict. So even the passing lines below do not meet the card's evidence rule. I have not made up a SHA or run id.

- head SHA: **not returned by run_tests**
- run id: **not returned by run_tests**
- test_cmd: **not returned**. The only command I know is the call I made: `run_tests files="scripts/test/workbench-calibration.mjs"`, with no patch.

## Verdict line for each check the card names

| Card check | Verdict from the bench | Line quoted |
|---|---|---|
| No patch: real test green | **RED** | `✗ no patch: the real test is green on a fresh copy`, with `sudo: I'm sorry nobody. I'm afraid I can't do that` |
| GOOD patch green | **RED** | `✗ GOOD patch applies and the test stays green`. The patch applied (`"applied": true`) but `commons/test/json-not-a-page.mjs` exited 1 with the same sudo message. |
| BAD patch (#461 JSON page-wrap, built at run time) red | **green** | `✓ BAD patch applies and the SAME test turns red (the bench can tell good from bad)` |
| Non-applying patch reported as not applied | **green** | `✓ a patch that does not apply is reported as not applied, with no results` |
| No secrets visible | **RED, not shown** | `✗ inside the bench: no secret in the environment, no .env, no data folder, the original .env unreadable`, with the same sudo message. The check died before it could judge anything. |

The BAD-patch line is not evidence of anything on its own. With no patch the test is already red because of sudo, so "turns red" cannot separate the bad patch from the environment. The bench's own no-patch and GOOD-patch lines show the baseline is broken.

## Other lines (full output)

Green:
- setup: the line the bad patch breaks is still in server.mjs
- NOTHING-RAN control (patch): a patch that does not apply reads could_not_run, never failed
- NOTHING-RAN control (file): a test file that is not there reads could_not_run, never failed
- the run_tests tool is offered to sessions
- through the session tool, the kin's bad patch reads FAIL, and the real tree is untouched
- a patch from outside teams/ is refused
- only files under commons/test or scripts/test run
- a test that ran and exited 1 reads failed (the two are told apart)
- a run killed at the time limit reads timeout, not failed
- a process that could not start reads could_not_run
- a missing RELATIVE module is the change's fault: failed, not could_not_run

Red (4):
1. no patch: the real test is green on a fresh copy
2. GOOD patch applies and the test stays green
3. inside the bench: no secret in the environment, no .env, no data folder, the original .env unreadable
4. NOTHING-RAN control (environment): a missing installed package reads could_not_run with the package named. It read `outcome: "failed"`, `exit 1`, tail `sudo: I'm sorry nobody. I'm afraid I can't do that`, for `scripts/test/needs-a-package.mjs`.

Closing lines: `4 FAILED: the workbench cannot be trusted` / `Verdict: failed`.

## Diagnosis (from the output only)

Every red line carries the same tail: `sudo: I'm sorry nobody. I'm afraid I can't do that`. The tests inside the bench appear to call `sudo` (or something that wraps it). In this session's sandbox the process runs as user `nobody` with sudo denied. That would explain two things:

- Checks that need to run a real test, or to inspect the environment from inside the bench (no-patch, GOOD patch, secrets, missing-package), fail with exit 1.
- The environment control reads `failed` instead of `could_not_run`. The bench labels a sudo refusal as the change's fault, which is the confusion the pair was built to catch.

I have not read the scripts, because the card says I only run the test and write the report. This is an inference to be checked by whoever owns the runner.

## Suggested next step (for Setu / Boardy)

1. Find out which step in the bench calls `sudo` and why it is denied for the session user. Possible fixes are to give the session sandbox the privilege or to remove the `sudo` call.
2. Make `run_tests` return the head SHA, run id and test_cmd in its output, so quotes can meet the card's evidence rule.
3. Re-run this item once the baseline is green.
4. Consider classifying a `sudo` refusal as `could_not_run`.

I wrote no patch and changed nothing outside `teams/crew/outputs/`.
