# CI mutant-arm guard fix-forward proof

`DOOR_MUTANT_WORKFLOW` selects the workflow parsed by the two new checks; without it, the guard reads `.github/workflows/door-mutant.yml`. For these proofs, throwaway copies were written under `/tmp/ci-mutant-arm-fixforward.fpBgqJ/`. The repository workflow was not changed.

## Mutant 1: `push` removed

The copy `door-mutant-no-push.yml` differs only by removing the `push:` entry; `workflow_dispatch:` remains.

```sh
DOOR_MUTANT_WORKFLOW=/tmp/ci-mutant-arm-fixforward.fpBgqJ/door-mutant-no-push.yml node --test commons/test/ci-mutant-arm.mjs
```

```text
TAP version 13
# Subtest: a CI workflow runs the door-more-links mutant arm and fails the job when the arm misses the planted dead link
ok 1 - a CI workflow runs the door-more-links mutant arm and fails the job when the arm misses the planted dead link
  ---
  duration_ms: 1.427233
  type: 'test'
  ...
# Subtest: door-mutant.yml keeps the push trigger
not ok 2 - door-mutant.yml keeps the push trigger
  ---
  duration_ms: 0.447942
  type: 'test'
  location: '/tmp/crew-work-kU4dW0/commons/test/ci-mutant-arm.mjs:35:1'
  failureType: 'testCodeFailure'
  error: '/tmp/ci-mutant-arm-fixforward.fpBgqJ/door-mutant-no-push.yml: on: must include push and retain the existing triggers'
  code: 'ERR_ASSERTION'
  name: 'AssertionError'
  expected: true
  actual: false
  operator: '=='
  stack: |-
    TestContext.<anonymous> (file:///tmp/crew-work-kU4dW0/commons/test/ci-mutant-arm.mjs:42:10)
    Test.runInAsyncScope (node:internal/test_runner/test:1047:25)
    Test.processPendingSubtests (node:internal/test_runner/test:744:18)
    Test.postRun (node:internal/test_runner/test:1173:19)
    Test.run (node:internal/test_runner/test:1101:12)
    async startSubtestAfterBootstrap (node:internal/test_runner/harness:296:3)
  ...
# Subtest: door-mutant.yml cannot ignore a red mutant arm with continue-on-error
ok 3 - door-mutant.yml cannot ignore a red mutant arm with continue-on-error
  ---
  duration_ms: 0.142509
  type: 'test'
  ...
1..3
# tests 3
# suites 0
# pass 2
# fail 1
# cancelled 0
# skipped 0
# todo 0
# duration_ms 68.165006
```

## Mutant 2: `continue-on-error` added

The copy `door-mutant-continue-on-error.yml` differs only by adding `continue-on-error: true` to the step named `The detector still catches a planted dead link (MUTANT_MISSING_LINK=1 must fail)`.

```sh
DOOR_MUTANT_WORKFLOW=/tmp/ci-mutant-arm-fixforward.fpBgqJ/door-mutant-continue-on-error.yml node --test commons/test/ci-mutant-arm.mjs
```

```text
TAP version 13
# Subtest: a CI workflow runs the door-more-links mutant arm and fails the job when the arm misses the planted dead link
ok 1 - a CI workflow runs the door-more-links mutant arm and fails the job when the arm misses the planted dead link
  ---
  duration_ms: 1.3921
  type: 'test'
  ...
# Subtest: door-mutant.yml keeps the push trigger
ok 2 - door-mutant.yml keeps the push trigger
  ---
  duration_ms: 0.178821
  type: 'test'
  ...
# Subtest: door-mutant.yml cannot ignore a red mutant arm with continue-on-error
not ok 3 - door-mutant.yml cannot ignore a red mutant arm with continue-on-error
  ---
  duration_ms: 0.422559
  type: 'test'
  location: '/tmp/crew-work-kU4dW0/commons/test/ci-mutant-arm.mjs:45:1'
  failureType: 'testCodeFailure'
  error: '/tmp/ci-mutant-arm-fixforward.fpBgqJ/door-mutant-continue-on-error.yml: job mutant, step The detector still catches a planted dead link (MUTANT_MISSING_LINK=1 must fail) must not set continue-on-error: true; a red mutant arm must fail the job'
  code: 'ERR_ASSERTION'
  name: 'AssertionError'
  expected: true
  actual: true
  operator: 'notStrictEqual'
  stack: |-
    TestContext.<anonymous> (file:///tmp/crew-work-kU4dW0/commons/test/ci-mutant-arm.mjs:54:14)
    Test.runInAsyncScope (node:internal/test_runner/test:1047:25)
    Test.processPendingSubtests (node:internal/test_runner/test:744:18)
    Test.postRun (node:internal/test_runner/test:1173:19)
    Test.run (node:internal/test_runner/test:1101:12)
    async Test.processPendingSubtests (node:internal/test_runner/harness:296:3)
    async Test.run (node:internal/test_runner/test:744:7)
  ...
1..3
# tests 3
# suites 0
# pass 2
# fail 1
# cancelled 0
# skipped 0
# todo 0
# duration_ms 72.307667
```
