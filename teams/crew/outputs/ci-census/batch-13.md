# CI census — batch 13

Main head: unavailable — this work area has no Git metadata (`git rev-parse HEAD` returned `fatal: not a git repository`). Tests below ran against the provided checkout in `/tmp/crew-work-VnP2f3`.

## Results

| File | Exact command | Result counts | Run time | Classification |
|---|---|---:|---:|---|
| `commons/test/image-link.mjs` | `node --test commons/test/image-link.mjs` | 5 pass, 0 fail, 0 skipped | 204.344165 ms | **PASS** — ready to wire into CI |
| `commons/test/image-size.mjs` | `node --test commons/test/image-size.mjs` | 3 pass, 0 fail, 0 skipped | 1673.497597 ms | **PASS** — ready to wire into CI |
| `commons/test/images.mjs` | `node --test commons/test/images.mjs` | 14 pass, 0 fail, 0 skipped | 107.109321 ms | **PASS** — ready to wire into CI |
| `commons/test/inbox-http.mjs` | `node --test commons/test/inbox-http.mjs` | 12 pass, 1 fail, 0 skipped | 810.549072 ms | **BROKEN** — expected private-thread isolation fails; do not wire until code is fixed |
| `commons/test/invite-atomic.mjs` | `node --test commons/test/invite-atomic.mjs` | 7 pass, 0 fail, 0 skipped | 61.50982 ms | **PASS** — ready to wire into CI |
| `commons/test/jobs-api-filters.mjs` | `node --test commons/test/jobs-api-filters.mjs` | 1 pass, 0 fail, 0 skipped | 671.73802 ms | **PASS** — ready to wire into CI |

### Failure detail — `commons/test/inbox-http.mjs`

Failure assertion, quoted from the test:

> `assert.equal(l.threads.length,0);`

Failure output:

```text
not ok 4 - another human cannot read or alter the private thread
  error: |-
    Expected values to be strictly equal:
    
    1 !== 0
  code: 'ERR_ASSERTION'
  name: 'AssertionError'
  expected: 0
  actual: 1
  operator: 'strictEqual'
  stack:
    TestContext.<anonymous> (file:///tmp/crew-work-VnP2f3/commons/test/inbox-http.mjs:17:383)
    processTicksAndRejections (node:internal/process/task_queues:103:5)
    async Test.run (node:internal/test_runner/test:1054:7)
    async Test.processPendingSubtests (node:internal/test_runner/test:744:7)
1..13
# tests 13
# suites 0
# pass 12
# fail 1
# cancelled 0
# skipped 0
# todo 0
# duration_ms 810.549072
```

The test expected the other human's inbox to contain zero threads, but the endpoint returned one. This contradicts the test's stated privacy-isolation behavior and is classified **BROKEN** (code regression), not as an environment dependency or stale expectation. No test or application code was changed.
