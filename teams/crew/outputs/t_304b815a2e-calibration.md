# Crew pilot 1: calibration pair, run from inside a crew session

Item t_304b815a2e · session 2026-12-18T05:10Z · outcome: **COULD NOT RUN (bench finding). The pilot stops here until understood.**

## The run

- Run id: `bench-20261218051057-w4d3k`
- Head SHA: `688c385dadb8557d8dc426a30fc9974c89d932af`
- test_cmd: `scripts/test/workbench-calibration.mjs`
- Result: `FAIL scripts/test/workbench-calibration.mjs (exit 1, 17 s)`, "5 FAILED: the workbench cannot be trusted"

Note: this time run_tests did return head, run id and test_cmd for the outer run. The inner runs the calibration makes (`bench-20261218051103-w5xdo`, `bench-20261218051114-kbo71`) showed `head: null` / `head unknown`.

## Verdict line per check

| Check | Result | Quote |
|---|---|---|
| setup: the line the bad patch breaks is still in server.mjs | ✓ | `✓ setup: the line the bad patch breaks is still in server.mjs` |
| No-patch green | **✗ RED** | `✗ no patch: the real test is green on a fresh copy` → `sudo: I'm sorry nobody. I'm afraid I can't do that` (exit 1) |
| GOOD patch green | **✗ RED** | `✗ GOOD patch applies and the test stays green`; inner run `bench-20261218051103-w5xdo`, `"applied": true`, `commons/test/json-not-a-page.mjs` exit 1, same sudo message |
| BAD patch (bench's own, #461 JSON page-wrap) red | ✓ | `✓ BAD patch applies and the SAME test turns red (the bench can tell good from bad)`. This is not meaningful evidence on its own: the test is red with no patch too, so red here is not told apart from the sudo failure |
| Non-applying patch reported as not applied | ✓ | `✓ a patch that does not apply is reported as not applied, with no results`; `✓ NOTHING-RAN control (patch)`; `✓ NOTHING-RAN control (file)` |
| Session tool: bad patch reads FAIL with run id, head, test_cmd, real tree untouched | **✗ RED** | inner run `bench-20261218051114-kbo71 · head unknown · test_cmd: commons/test/json-not-a-page.mjs`, FAIL with the sudo message (head unknown) |
| No secrets visible | **✗ RED** | `✗ inside the bench: no secret in the environment, no .env, no data folder, the original .env unreadable` → `sudo: I'm sorry nobody. I'm afraid I can't do that` |
| NOTHING-RAN control (environment): missing package reads could_not_run | **✗ RED** | `scripts/test/needs-a-package.mjs` came back `"outcome": "failed"`, exit 1, same sudo message, instead of could_not_run |
| Other checks (patch outside teams/ refused, only commons/test & scripts/test run, tool offered, ran-and-exit-1 reads failed, timeout, could-not-start, relative module = failed) | ✓ | all passed |

## Finding

Four checks (no patch, GOOD patch, secrets, environment control) plus the session-tool check fail, all with the same stderr: `sudo: I'm sorry nobody. I'm afraid I can't do that`. Each inner test process seems to be launched through `sudo` (probably to drop to the user `nobody`), and the sandbox this session runs in refuses it. The test files themselves never ran (exit 1 in 3 ms). This is the same failure as the attempts of 2026-12-14T01:11 and T05:11. It is a bench/environment problem, not a code change, and I changed no code.

Because the no-patch run is red, the bench cannot yet tell a good change from a bad one in this environment. The "BAD patch red" tick is a false comfort.

Needs: someone who owns the runner (Setu built it, so Boardy certifies) to look at how run_tests launches tests (the `sudo -u nobody` step) in the session sandbox, and at why the inner runs report `head: null`.

Per the card: run_tests did not return PASS, so this is not a done item. Handed back with `desk_fail` (could_not_run).
