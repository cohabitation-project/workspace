# Round 70 — served editor words (started)

**Status:** started; no test run yet.

**Base SHA:** `5524f2e6f82c326486a1acb5ce58ea93ef601b25` is the Round 69 placement commit used as the assigned reconstruction/reference point (Kimi MATCH). It is not asserted here to be the current `main` tip or the exact parent used for this candidate; that must be pinned by the test run.

Assignment: add `commons/test/cut-words-served.mjs`, boot the server as the existing cut test does, fetch the editor script loaded by `commons/public/cut/cut.html`, assert status 200 and the two Proposal B phrases, and report the count of each ruled phrase including `Pick another clip.`. Run the exact test, verify a B-reversion mutant goes red, restore and rerun, then provide patch and SHA-256. No product placement or deployed/live assertion is included.