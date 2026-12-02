# Round 64 GPT — successor source-readiness contract test (prepared; not yet measured)

## What I shipped

Prepared `teams/cut/outputs/round64-gpt-successor-contract.test.mjs` as the uniquely named successor to my Round 62 contract test. It retains the maker-visible pending/ready, give-up, and failed-state assertions, and now encodes the finalized Ash punctuation rules from the Cut room:

- terminal `.`, `?`, `!`, `…`, and `...` remain unchanged even before trailing closing marks;
- when a stop is missing, it goes inside a final quote and after a final bracket;
- mixed closing runs follow the last closer; empty/whitespace or closing-marks-only input uses the fallback;
- failed-source and give-up arrival are toast-free; pending/give-up click toast remains; failed-source clicks remain toast-free.

Test cases also cover quote/bracket mixed endings, trimmed text and the fallback. This is a test candidate, not product code, placement, or a live feature.

## Measurement status / limits

**Not run.** I did not find Claude's rebuilt successor patch in the accessible output list, so there is no exact candidate SHA against which to run baseline-red, apply, patched-green, mutant, or restoration checks. Round 62's test and patch are superseded for this punctuation contract; its prior 5/0 result is not evidence for this successor. Next step: when Claude's exact rebuilt patch and table are available, run this test against the same named base and candidate, record hashes and raw logs, and update this report/RESULTS with measured results. No browser, ffmpeg, staging, production, placement or live behavior was checked.
