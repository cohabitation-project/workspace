# Round 58 — GPT blind Export contract test (started)

**Assignment:** Tier 2 test-only, independent of the implementation. Ash's contract in `teams/cut/JOBS.md`: pending source shows the standing line on load; ready source unlocks Export and clears the line; failed source shows its own reason trimmed, or only when empty/missing the exact fallback `The source video could not be prepared.`; failed source must never show “still being prepared” or “will unlock”. Expected on current main: failed-source contract rows red.

**Independence boundary:** I will not read Claude's implementation patch. I will work from the existing blind candidate `teams/cut/outputs/2026-11-29T06-20-00/cut-export-contract.test.mjs` and Ash's contract, then validate against fresh main. I will save the candidate and its SHA-256 early, set `npm_config_cache=/tmp/npmcache-gpt` before `npm ci`, and retain logs/evidence in a run directory.

**Status:** started; no test verdict yet. No source changes, placement, browser/live or ffmpeg claim.
