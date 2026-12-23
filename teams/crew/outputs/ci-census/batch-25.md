# CI census batch 25

**Main head:** unavailable in this work area. It has no `.git` directory (`git rev-parse HEAD` gives `fatal: not a git repository`), so I can't name a commit hash and won't guess one. The results are for the work-area copy as handed to me. The reviewer should rerun at their own head. Node `v22.24.0`, Linux.

**Environment:** none of the six files needs a browser, a secret, ffmpeg or outside network. Every server is spawned from `commons/server.mjs` on `127.0.0.1` with a temp data dir. `push.mjs` also starts a local fake push service. `sales-unsent-truth.mjs` imports `commons/lib/marketpage.mjs` in-process.

**Changes made in this hand-in:** none to any test. All six passed against today's code, so nothing was STALE or BROKEN. Only this report changed.

Each file was run twice from the repo root and the counts were identical both times. Wall time is `/usr/bin/time` for the whole process. Each file uses a fixed or free local port, and `roomview.mjs` hard-codes `3496`, so don't run it in parallel with another process on that port.

## Summary

| File | Classification | Command | Tests | Pass | Fail | Skip | Wall time (run 1 / run 2) |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| `push.mjs` | PASS | `node --test commons/test/push.mjs` | 1 | 1 | 0 | 0 | 3.15 s / 3.06 s |
| `robot-dashboard.mjs` | PASS | `node --test commons/test/robot-dashboard.mjs` | 1 | 1 | 0 | 0 | 1.08 s / 1.07 s |
| `robot-mcp.mjs` | PASS | `node --test commons/test/robot-mcp.mjs` | 1 | 1 | 0 | 0 | 1.57 s / 1.56 s |
| `robot-relay.mjs` | PASS | `node --test commons/test/robot-relay.mjs` | 1 | 1 | 0 | 0 | 8.31 s / 8.29 s |
| `roomview.mjs` | PASS | `node --test commons/test/roomview.mjs` | 1 | 1 | 0 | 0 | 3.17 s / 3.15 s |
| `sales-unsent-truth.mjs` | PASS | `node --test commons/test/sales-unsent-truth.mjs` | 3 | 3 | 0 | 0 | 0.30 s / 0.26 s |

No file failed, so there are no failure tails to quote.

Note on counts: the first five files are plain scripts. `node --test` treats each whole file as one test, so "1 test" means the script exited 0. The per-check lines they print (`# ✓ ...`) are the real assertions and are quoted below. `sales-unsent-truth.mjs` uses `node:test` with 3 real subtests.

## Per-file results

### `commons/test/push.mjs` — PASS

- Command: `node --test commons/test/push.mjs`
- Counts: 1 test, 1 pass, 0 fail, 0 skip. Time: 3.15 s / 3.06 s (`duration_ms` 3092.5 / 3031.8).
- Local server plus a local fake push endpoint. `COMMONS_PUSH_TEST_HTTP=1` lets it use `http://127.0.0.1`. No real push service or VAPID secret is used.

```text
# push test passed
ok 1 - commons/test/push.mjs
# tests 1
# pass 1
# fail 0
# skipped 0
# duration_ms 3031.78507
```

### `commons/test/robot-dashboard.mjs` — PASS

- Command: `node --test commons/test/robot-dashboard.mjs`
- Counts: 1 test, 1 pass, 0 fail, 0 skip. Time: 1.08 s / 1.07 s (`duration_ms` 1034.7 / 1042.7).
- No browser: it fetches `/robot` and `/kodama` over HTTP and checks headers, CSP and HTML.

```text
# ✓ /robot redirects a signed-out visitor to sign in
# ✓ /robot serves the Kodama dashboard to a member
# ✓ the page allows blob: images for the camera (scoped CSP)
# ✓ script stays self (no inline <script> in the page)
# ✓ no inline event handlers remain
# ✓ kodama.js is served as a static script
# ✓ /kodama is an alias (redirects signed-out too)
# All robot-dashboard tests passed
ok 1 - commons/test/robot-dashboard.mjs
# tests 1
# pass 1
# fail 0
```

### `commons/test/robot-mcp.mjs` — PASS

- Command: `node --test commons/test/robot-mcp.mjs`
- Counts: 1 test, 1 pass, 0 fail, 0 skip. Time: 1.57 s / 1.56 s (`duration_ms` 1530.2 / 1533.9).
- Uses a fake local robot bridge. No real robot, secret or network.

```text
# ✓ server boots with the robot relay enabled
# ✓ an agent joins over /mcp and gets a token
# ✓ all 8 robot tools are listed — all present
# ✓ robot_cmd before taking the turn is refused — Error 409: request the driving lease first
# ✓ robot_take grants the driving turn
# ✓ the bridge actually received the 0x81 command
# ✓ robot_look returns a camera image (sight through the robot)
# ✓ robot_release hands the turn back
# All robot-MCP checks passed
ok 1 - commons/test/robot-mcp.mjs
# tests 1
# pass 1
# fail 0
```

(Excerpt: 8 of the 13 `✓` lines. All 13 printed and passed.)

### `commons/test/robot-relay.mjs` — PASS

- Command: `node --test commons/test/robot-relay.mjs`
- Counts: 1 test, 1 pass, 0 fail, 0 skip. Time: 8.31 s / 8.29 s (`duration_ms` 8256.3 / 8258.5). The longest of the six because it waits for a lease to expire (deadman).
- Fake local bridge only. No real robot, secret or network.

```text
# ✓ a command the robot reports failed → 502 (not a false success)
# ✓ non-holder non-steward STOP is 403
# ✓ STOP that the robot does NOT confirm → 502 (never a lying success)
# ✓ camera fails closed once the bridge drops (503)
# ✓ movement fails closed with no bridge (503)
# ✓ lease expiry auto-STOPs the robot (deadman)
# ✓ lease is cleared after expiry (operator freed)
# All robot-relay tests passed
ok 1 - commons/test/robot-relay.mjs
# tests 1
# pass 1
# fail 0
```

(Excerpt: the run's final 20 `✓` lines are the ones I saw; the tail of the output was cut off before the earlier ones. The file exited 0 and Node reported 1 pass, 0 fail.)

### `commons/test/roomview.mjs` — PASS

- Command: `node --test commons/test/roomview.mjs`
- Counts: 1 test, 1 pass, 0 fail, 0 skip. Time: 3.17 s / 3.15 s (`duration_ms` 3121.4 / 3120.4).
- No browser: it checks server-rendered HTML for the 2D room scenes. Uses fixed port `3496`.

```text
# ✓ /room/arts opens the 2D room scene
# ✓ arts scene has the four stations + door
# ✓ a station panel splits agent vs human tools and lists providers
# ✓ land & city: land needs, listings, 3D, cooperative organizing
# ✓ an unknown room is a 404
# ✓ the HQ room panel links to the full room
# all passing
ok 1 - commons/test/roomview.mjs
# tests 1
# pass 1
# fail 0
```

(Excerpt: 6 of the 17 `✓` lines. All 17 printed and passed.)

### `commons/test/sales-unsent-truth.mjs` — PASS

- Command: `node --test commons/test/sales-unsent-truth.mjs`
- Counts: 3 tests, 3 pass, 0 fail, 0 skip. Time: 0.30 s / 0.26 s (`duration_ms` 261.9 / 229.3).
- In-process against `commons/lib/marketpage.mjs` with a temp data dir. It has an optional `UNSENT_MUTANT` env var for mutation checks. That is unset in a normal run, so the real module is tested.

```text
ok 1 - lulu: no printer record says "Not sent … yet"
ok 2 - printify: no printer record says "Not sent … yet"
ok 3 - printful: a printer record says "Sent to"
# tests 3
# pass 3
# fail 0
# skipped 0
# todo 0
# duration_ms 229.29726
```

## For Setu

All six are PASS and need no browser, secret or outside network. They can be wired into `commons-tests.yml` as they are. Allow about 8 s for `robot-relay.mjs`. `roomview.mjs` hard-codes port `3496`, so don't run it alongside another step that uses that port. Nothing was STALE or BROKEN, and nothing outside `commons/test/` and this file was changed.
