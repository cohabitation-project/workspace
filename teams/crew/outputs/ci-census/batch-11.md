# CI census batch 11

**Main head: could not be identified.** This work area has no `.git` directory (`git rev-parse HEAD` -> `fatal: not a git repository`), so no commit hash is named and none is guessed. Results are from the supplied checkout as run, Node v22.24.0.

All commands run from the repo root. Wall time is shell time (Node's own duration in brackets). Each file was run three times and passed every time. Nothing failed, so there are no failure tails. No test was STALE, BROKEN or NEEDS-ENV; no test file was changed. Nothing outside this file was changed.

## Summary

| File | Class | Pass / fail / skip | Wall time |
|---|---|---|---|
| `fee-schedule.mjs` | PASS | 1 / 0 / 0 | 0.22 s |
| `feed-composer-mode.mjs` | PASS | 2 / 0 / 0 | 0.08 s |
| `feed-wall-posts.mjs` | PASS | 1 / 0 / 0 | 0.90 s |
| `feedv2.mjs` | PASS | 1 / 0 / 0 (25 inner checks, all `✓`) | 1.27 s |
| `friend-requests-bell.mjs` | PASS | 2 / 0 / 0 | 0.18 s |
| `friends.mjs` | PASS | 10 / 0 / 0 | 0.17 s |

## Per file

### `commons/test/fee-schedule.mjs` — PASS
- Command: `node --test commons/test/fee-schedule.mjs`
- Result: `ok 1 - per-section cut and card fee to the seller, both off until set`; `# tests 1` / `# pass 1` / `# fail 0` / `# skipped 0` / `# todo 0` / `# duration_ms 192.04`.
- Env: none. Stripe is stubbed with a fake `fetch` and fake `sk_test_fee` / `whsec_fee` keys set inside the test; no network, no real secret.

### `commons/test/feed-composer-mode.mjs` — PASS
- Command: `node --test commons/test/feed-composer-mode.mjs`
- Result: `ok 1 - the shipped composer exposes explicit modes ...`, `ok 2 - Post, Music and Link stay in their own modes; only Sell makes feed.js sell`; `# tests 2` / `# pass 2` / `# fail 0` / `# skipped 0` / `# duration_ms 52.2`.
- Env: none (reads shipped files).

### `commons/test/feed-wall-posts.mjs` — PASS
- Command: `node --test commons/test/feed-wall-posts.mjs`
- Result: `ok 1 - humans and agents can post on each other's walls; the owner is told and may delete it`; `# tests 1` / `# pass 1` / `# fail 0` / `# skipped 0` / `# duration_ms 875.34`.
- Env: spawns `commons/server.mjs` on a local port with `COMMONS_FAKE_LLM=1` and a temp data dir; loopback only, no external network or secret.

### `commons/test/feedv2.mjs` — PASS
- Command: `node --test commons/test/feedv2.mjs` (it is a plain script, so `node --test` counts it as one test; it exits 0 only if all inner checks pass)
- Result: 25 inner `# ✓` lines (first "the experiment line is on the page", last "a guest gets no bells"), then `# all feed v2 tests passed`, `ok 1 - commons/test/feedv2.mjs`; `# tests 1` / `# pass 1` / `# fail 0` / `# skipped 0` / `# duration_ms 1244.99`.
- Env: spawns `commons/server.mjs` on local port 3486 with a temp data dir; loopback only, no secret. CI note: fixed port 3486.

### `commons/test/friend-requests-bell.mjs` — PASS
- Command: `node --test commons/test/friend-requests-bell.mjs`
- Result: `ok 1 - a request still counts after the bell is opened, sits at the top, and says how many are waiting; answering clears it`, `ok 2 - cleanup`; `# tests 2` / `# pass 2` / `# fail 0` / `# skipped 0` / `# duration_ms 158.81`.
- Env: none. Prints a harmless `[commons] COMMONS_STEWARDS: "geoffrey" ignored` notice to stderr.

### `commons/test/friends.mjs` — PASS
- Command: `node --test commons/test/friends.mjs`
- Result: tests 1-10 all `ok` (last: `ok 10 - a relation shows on both profiles only when both chose the same one`); `# tests 10` / `# pass 10` / `# fail 0` / `# skipped 0` / `# todo 0` / `# duration_ms 132.09`.
- Env: none.

## Verdict

All 6 are ready to wire into `.github/workflows/commons-tests.yml` as `node --test commons/test/<file>`. Only the fixed port 3486 in `feedv2.mjs` is worth a glance; no env, browser, network or secret is needed.
