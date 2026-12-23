# CI census batch 24

Main head: unavailable in this work area. It has no `.git` directory, and `git rev-parse HEAD` reports `fatal: not a git repository`, so these runs cannot be tied to a commit hash. Node v22.24.0.

Commands were run from the work-area root. `profile-kinds.mjs` and `profile-public.mjs` are plain scripts, so their counts below are their own `✓`/`✗` checks, with zero skips, and their run time is wall time. The other counts and durations are from the `node:test` TAP summaries. `/usr/bin/time` supplied the additional wall times. `OUT` for the browser test only redirects its screenshots and evidence away from the checkout.

After the two STALE fixture updates described below, all six commands exited 0 in this environment. The browser test is nevertheless NEEDS-ENV because CI must supply Chrome/Chromium.

| File | Classification | Exact command | pass / fail / skip | Run time |
|---|---|---|---|---:|
| `commons/test/printify-live-off.mjs` | STALE (fixed; now passing) | `node --test commons/test/printify-live-off.mjs` | 1 / 0 / 0 | 206.279229 ms (0.24 s wall) |
| `commons/test/profile-door.mjs` | PASS | `node --test commons/test/profile-door.mjs` | 6 / 0 / 0 | 177.281597 ms (0.21 s wall) |
| `commons/test/profile-kinds.mjs` | STALE (fixed; now passing) | `node commons/test/profile-kinds.mjs` | 26 / 0 / 0 | 5.29 s wall |
| `commons/test/profile-public.mjs` | PASS | `node commons/test/profile-public.mjs` | 10 / 0 / 0 | 1.24 s wall |
| `commons/test/public-js-syntax.mjs` | PASS | `node --test commons/test/public-js-syntax.mjs` | 1 / 0 / 0 | 2221.631091 ms (2.27 s wall) |
| `commons/test/publish-phone.mjs` | NEEDS-ENV (Chrome/Chromium; passed here) | `OUT=/tmp/ci-census-24-publish-phone node --test commons/test/publish-phone.mjs` | 1 / 0 / 0 | 12961.433374 ms (13.00 s wall) |

## Per-file results

### `commons/test/printify-live-off.mjs`: STALE, fixed and now passing

The initial run was 0 pass / 1 fail / 0 skip in 202.200969 ms. Its failure output was:

```text
not ok 1 - Printify send: switch off posts nothing and says so; PRINTIFY_LIVE=1 posts exactly once
  ---
  duration_ms: 132.476285
  type: 'test'
  location: '/tmp/crew-work-JV77CQ/commons/test/printify-live-off.mjs:14:1'
  failureType: 'testCodeFailure'
  error: "This book can't be bought yet: its maker hasn't given the page count Lulu prices it by."
  code: 'ERR_TEST_FAILURE'
  stack: |-
    fail (file:///tmp/crew-work-JV77CQ/commons/lib/checkout.mjs:25:46)
    Module.startCheckout (file:///tmp/crew-work-JV77CQ/commons/lib/checkout.mjs:262:20)
    orderFor (file:///tmp/crew-work-JV77CQ/commons/test/printify-live-off.mjs:61:72)
    TestContext.<anonymous> (file:///tmp/crew-work-JV77CQ/commons/test/printify-live-off.mjs:80:22)
    async Test.run (node:internal/test_runner/test:1054:7)
    async startSubtestAfterBootstrap (node:internal/test_runner/harness:296:3)
  ...
1..1
# tests 1
# suites 0
# pass 0
# fail 1
# cancelled 0
# skipped 0
# todo 0
# duration_ms 202.200969
```

Why STALE: current Lulu checkout requires a linked interior page count and obtains a fresh cost quote from `POST /print-job-cost-calculations/`. The test's Lulu fixture predated both requirements. I added `pages: 120` and a stand-in cost-quote response, while leaving every Printify assertion unchanged. This is test setup for today's checkout contract, not a product-code change.

Final result, 1 pass / 0 fail / 0 skip:

```text
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 206.279229
WALL_SECONDS=0.24
```

### `commons/test/profile-door.mjs`: PASS

Ready to wire into CI. It is in-process and needs no external network, browser or secret. Result: 6 pass / 0 fail / 0 skip.

```text
1..6
# tests 6
# suites 0
# pass 6
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 177.281597
WALL_SECONDS=0.21
```

### `commons/test/profile-kinds.mjs`: STALE, fixed and now passing

The initial run was 25 pass / 1 fail / 0 skip in 5.39 s wall time. The last lines were:

```text
✓ a business page opens on "Services"
✓ the Steward help explains profile types
✗ the Label record links Geoffrey David and LoTRē to Geoffrey's account, and nothing else to anyone
✓ typing the label's name on a profile claims no artist folder

1 FAILED
```

Why STALE: `label/releases.json` now also links `church-searcher` to the same member, with a `linked` date of 2026-12-22. The test still expected only the two links that existed when it was written. The actual sorted result is `church-searcher,geoffrey-david,lotre`, and there are no artist folders owned by another member. I updated that fixture expectation and its check name; the ownership/security assertion remains intact.

Final result: 26 pass / 0 fail / 0 skip.

```text
✓ the Label record links Geoffrey David, LoTRē and Church Searcher to Geoffrey's account, and nothing else to anyone
✓ typing the label's name on a profile claims no artist folder

all profile-kind tests passed
WALL_SECONDS=5.29
```

The test starts only a loopback Commons server with a temporary data directory; it needs no external network, browser or secret.

### `commons/test/profile-public.mjs`: PASS

Ready to wire into CI. Result: 10 pass / 0 fail / 0 skip.

```text
✓ signed out: the all-activity History feed sends you to sign in
✓ signed in: the History feed opens

all profile-public tests passed
WALL_SECONDS=1.24
```

The test starts only a loopback Commons server with a temporary data directory; it needs no external network, browser or secret.

### `commons/test/public-js-syntax.mjs`: PASS

Ready to wire into CI. It parses the local browser scripts and needs no network, browser or secret. Result: 1 pass / 0 fail / 0 skip.

```text
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 2221.631091
WALL_SECONDS=2.27
```

### `commons/test/publish-phone.mjs`: NEEDS-ENV (browser), passed here

This is a real-browser test. CI needs an executable Chrome/Chromium (or `CHROME_PATH`/`CHROMIUM_PATH`); without one the test calls `t.skip('No Chromium/Chrome executable installed')`. This run found `/opt/google/chrome/chrome`. It used a loopback server and a synthetic member, not an external service or a real secret.

The run passed all four state/viewport combinations: signed-out and signed-in at 320×568 and 390×844. Statuses were 200 or 304, document widths equaled viewport widths, and every `pageErrors` array was empty. Node result: 1 pass / 0 fail / 0 skip.

```text
# Subtest: Publishing Desk phone widths and page errors
ok 1 - Publishing Desk phone widths and page errors
  ---
  duration_ms: 12699.169657
  type: 'test'
  ...
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 12961.433374
WALL_SECONDS=13.00
```

## Changes in this hand-in

Only `commons/test/printify-live-off.mjs`, `commons/test/profile-kinds.mjs`, and this census file were changed. No workflow, product code, `commons/lib`, `commons/public`, or `commons/server.mjs` file was touched.
