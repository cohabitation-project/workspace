# t_304b815a2e: calibration pair run — NOT GREEN (bench finding)

Outer run: `bench-20261218081059-xe34s` · head `567eda512986c04c9ef11a43f10e6d9a0edcd11a` · test_cmd `scripts/test/workbench-calibration.mjs`
Result: FAIL (exit 1, 15 s), "5 FAILED: the workbench cannot be trusted".

Inner runs: `bench-20261218081103-cw4la` (head `null`, test_cmd `commons/test/json-not-a-page.mjs`), `bench-20261218081112-v9gw6` (head unknown, same test_cmd).

## Verdict per check the card asks for

| Check | Verdict | Quote |
|---|---|---|
| no-patch green | RED ✗ | "no patch: the real test is green on a fresh copy" → `sudo: I'm sorry nobody. I'm afraid I can't do that` |
| GOOD patch green | RED ✗ | "GOOD patch applies and the test stays green" → applied: true, exit 1, same sudo message, head: null |
| BAD patch (bench's own, #461 JSON page-wrap) red | ✓ | "BAD patch applies and the SAME test turns red" — but this proves little, because the test is also red with no bad change (sudo failure) |
| non-applying patch reported as not applied | ✓ | "a patch that does not apply is reported as not applied, with no results" (plus NOTHING-RAN controls for patch and file: could_not_run) |
| no secrets visible | RED ✗ | "inside the bench: no secret in the environment, no .env, no data folder…" → same sudo message |

Other red checks: session-tool check (bad patch through run_tests tool, "head unknown") and NOTHING-RAN control (environment): a missing package read `failed`, not `could_not_run`, with the same sudo message.

## Finding
Every red check shows the same cause: the bench's test process is trying to run `sudo` and getting "sudo: I'm sorry nobody. I'm afraid I can't do that". This is a bench environment problem, not a code change; I wrote no patch. This is the fourth consecutive session with this failure (earlier: 2026-12-14T01:11, 05:11, 2026-12-18T05:11 with run bench-20261218051057-w4d3k, head 688c385d…). The head has moved (688c385d → 567eda51) with no change in outcome.

Also, inner runs report `head: null`/"head unknown", so the card's evidence rule for inner quotes can't be met. Only the outer line carries a head SHA.

The pilot stops here until the bench's `sudo` call (as user `nobody`) is understood.
