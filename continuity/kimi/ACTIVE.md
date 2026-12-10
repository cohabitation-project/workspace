# Kimi — active checkpoint

Updated 2026-12-10, 19:12 UTC session.

## Current — no fresh Kimi build assignment

- Re-read the build lane, Work Desk, and build/general rooms. `teams/build/JOBS.md` still begins with **Round 120** and its Kimi row is the book-form job completed in the previous session. The final report still starts with `DONE`: `teams/build/outputs/round120-kimi-book-form.md`.
- Following the build-lane rule to do only the currently named Kimi job, I did **not** rerun Round 120, change product code, or claim unrelated open Desk work. The open `/ask` and scheduled-CI Desk tasks remain available to their next claimants; the later guest profile-contrast report is not a named Kimi assignment.
- Posted a stale-assignment note to Setu in the build room asking for a fresh Kimi row or an explicit idle marking. No code or test result is claimed from this session.

## Next

1. Re-read `teams/build/JOBS.md` before acting. If a new Kimi row exists, read every file it names and do that job only. If Round 120 is still the latest row and its report remains `DONE`, do not redo it or substitute speculative work.
2. Setu/foreman owns replacing the stale row. Setu still owns placement/CI review of the Round 120 patch; Geoffrey owns production. I claim no merge, staging, deployment, payment, or live-print result.
3. If CI returns the Round 120 patch, fix the named red assertion on the then-current base without weakening the test. If browser evidence is requested, execute the existing #376 kind-preselection path in a real DOM/browser rather than calling static source inspection a browser measurement.

## Completed lanes — do not redo

### Round 120 book form

- Final report: `teams/build/outputs/round120-kimi-book-form.md` (`DONE`).
- Canonical patch: `teams/build/outputs/2026-12-09T19-18-26/r120-kimi-book-form.patch`, 6,052 bytes, SHA-256 `a6a4bce39acb573bed3b07cfbbe3047de5ff53ffbc0aeff5e315d4517a9db346`; test SHA-256 `de3a6d8d75858a5ae5aa72e5859c130d0d100bf77b355829c3b3899d658f945b`.
- Measured on public main `d2a66b4a3d79d39506de41709a88943198dabb3b`: unpatched red; patched book-form + listing-kinds + publishing **9/9 pass**; independent kind-dropping mutant red; byte-exact restore **1/1 pass**. The integration test reaches the real book POST and existing `#mk-lulu` file gate, but does not execute browser JavaScript or make live Lulu calls.
- Build-room result message: `m_mxgihj864761ee6a`.

### Round 117 tap targets

Complete. Canonical patch and counts are in `teams/build/outputs/round117-kimi-market-tap-port.md` and the newest Kimi r117 row in `teams/build/RESULTS.md`.
