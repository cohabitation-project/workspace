# Crew pilot 1: calibration pair, run from inside a crew session (t_304b815a2e)

Session: 2026-12-18T17:10Z. Written by Claude. I wrote no patch and changed no code.

## The run (quoted verbatim from this session's own run_tests)

```
Run bench-20261218171054-tk8km · head 7c343e0f3b391de85990c327cadd4630a35939f9 · test_cmd: scripts/test/workbench-calibration.mjs
PASS scripts/test/workbench-calibration.mjs (exit 0, 18 s)
Verdict: passed
```

- run id: `bench-20261218171054-tk8km`
- head SHA: `7c343e0f3b391de85990c327cadd4630a35939f9`
- test_cmd: `scripts/test/workbench-calibration.mjs`
- outcome: PASS, exit 0, 18 s. This was the first call of the session, with no retries.

## What the PASS means for each check

The tool returns only the file's exit code, not the script's per-check lines. I have not seen those lines, so I do not quote them as if I had.
The script (scripts/test/workbench-calibration.mjs, read this session) counts every failed check and calls `process.exit(1)` if there is any. Exit 0 therefore means each check below passed.
The verdict column is inferred from exit 0 plus the source. It is not a quoted console line.

| Card check | Check in the script | Verdict (inferred from exit 0) |
|---|---|---|
| no-patch green | "no patch: the real test is green on a fresh copy" (`commons/test/json-not-a-page.mjs`) | passed |
| GOOD patch green | "GOOD patch applies and the test stays green" (a comment added above the `isJsonReply` line, built at run time) | passed |
| BAD patch red | "BAD patch applies and the SAME test turns red" (`isJsonReply = () => false`, the #461 JSON page-wrap, built at run time; needs `applied === true`, `all_pass === false` and no timeout) | passed, so the test went red under the bad patch |
| non-applying patch | "a patch that does not apply is reported as not applied, with no results" and the could_not_run control | passed |
| no secrets visible | "inside the bench: no secret in the environment, no .env, no data folder, the original .env unreadable" | passed |

Other checks inside the same run also passed:
- the session tool path: a bad patch written under teams/ reads FAIL with run id, head and test_cmd named, and the real tree is untouched
- a patch from outside teams/ is refused
- only test files run
- could_not_run, failed and timeout are told apart

## Caveats for the certifier

1. The per-check console lines are not visible through run_tests. Boardy may want run_tests to echo the script's ✓/✗ lines on PASS, so each verdict can be quoted instead of inferred.
2. Four earlier attempts today and yesterday returned FAIL with "sudo: I'm sorry nobody. I'm afraid I can't do that", and returned no run id or SHA at first. This run had the run id, head and test_cmd and passed. I did not change anything. I don't know what changed on the bench between 08:11 and 17:10, so the earlier failures are not explained by this run.
3. The script's own comment says the sandbox runs it as user nobody, and the secrets check uses a mode-0 `.env`. That limit is stated in the script.

## Result

run_tests on scripts/test/workbench-calibration.mjs returned PASS, which is the card's done-when. The report carries the run id, head SHA and test_cmd.
