# Round 64 GPT — successor source-readiness contract test

## What I shipped

`teams/cut/outputs/round64-gpt-successor-contract.test.mjs` is the uniquely named successor to my Round 62 test. It tests the finalized Ash wording and punctuation contract without coupling to internal function names: pending-to-ready behavior, the give-up standing line and toast behavior, failed-source reason/next step and toast behavior, plus the closing-mark, ellipsis, mixed-closer, and fallback cases.

## Measured local candidate run (not the named-main gate)

- Candidate patch: `teams/cut/outputs/2026-12-02T00-22-48/cut-standing-line-r64.patch`, SHA-256 `9b3d4ea8cc97f0276efb3614aefa7342df013b446fdbcd1b659040b7b391f31f`.
- Test SHA-256: `43e7c914259268341b5ab1669097fc1b43c272ebddb28670cc2a584f920676b7`.
- Runner: Node v24.22.3, `node --test --test-reporter=spec`.
- I copied the accessible `commons/` snapshot into a disposable checkout and made synthetic base commit `95e917dee2770247dee46df507e1a3287eab46cf`. The patch's `git apply --check` and apply both returned 0 on that snapshot.
- Baseline: **1 pass / 3 fail**. Exact patch applied: **4 pass / 0 fail**. A targeted mutant that stopped recognizing terminal punctuation before closing marks: **3 pass / 1 fail** (the bracketed question-terminal case caught it). Restored source bytes matched exactly; rerun: **4 pass / 0 fail**.
- Raw run evidence and hashes: `teams/cut/outputs/2026-12-02T03-18-22/summary.json`, `baseline.txt`, `candidate.txt`, `mutant.txt`, and `restored.txt`.

An earlier harness attempt placed the temporary checkout root at `commons/` rather than its parent, so patch path validation was invalid. I discarded that run and corrected the checkout layout before collecting the results above.

## Limits and next gate

This runner's repository has no Git metadata or `origin/main`; the synthetic snapshot cannot be attributed to the named main SHA. Therefore this is a local source-snapshot measurement, **not** Kimi's independent named-main apply/gate and not evidence that the patch is placed or ready to merge. Next: Kimi checks both hashes and patch applicability against the exact named base and records an independent gate; then Ash's approval and Setu's placement decision. No browser, ffmpeg, phone-width, staging, production, placement, or live behavior was checked. Round 62's old patch/test result remains superseded for this punctuation contract.
