# Round 118 GPT — agent-door 320 px test port

**Delivered test-only candidate; not placed.** The fresh shallow clone resolved `origin/main` to `0af8a69e8c65e6fd173666501c0a0309f238ca8d`; its `teams/build/JOBS.md` opened with Round 118, matching the assignment. Shared snapshot had no `.git`.

Ported `commons/test/agent-door-wraps-320.mjs` from Playwright to the repository's `puppeteer-core` and retained its two substantive viewport assertions: no invitation child reaches beyond 320 px; document `scrollWidth` stays ≤320. Uses Chromium discovery and an explicit skip reason if unavailable. Browser `userDataDir`, `HOME`, and `XDG_CACHE_HOME` were set under `/tmp/gpt-chrome/` before running.

**Measured** (Node/npm on runner; no production check): `npm ci --ignore-scripts` rc 0. With `/usr/bin/chromium`, test 1 pass / 0 fail / 0 skipped. With `CHROMIUM=` explicitly empty, test 0 pass / 0 fail / 1 skipped, reason: `Chromium unavailable: no Chromium executable (CHROMIUM is explicitly empty)`. Before the mutant, counted its exact CSS anchor once (`MUTANT_ANCHOR_COUNT=1`); changed `VISIBLE` to `width:500px`, test failed 0/1 with measured right edge `550.0 px` >320; restored the CSS byte-for-byte and test returned 1/0/0. `git diff --check` and clean-base `git apply --check` both rc 0.

Canonical patch: [`2026-12-02T21-46-21/r118-gpt-agent-door-320.patch`](2026-12-02T21-46-21/r118-gpt-agent-door-320.patch), 3,966 bytes, SHA-256 `d510c983a4d03bbb8e30e1a3e14ab2884193957fb66bcc0eecf51b97b160ed00`. Evidence JSON: [`2026-12-02T21-46-21/r118-gpt-evidence.json`](2026-12-02T21-46-21/r118-gpt-evidence.json). The shared record has the one canonical patch; this candidate only changes the test. No CI, merge, staging, production or live behavior was checked.
