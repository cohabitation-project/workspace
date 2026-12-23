# CI mutant-arm guard fix-forward proof

`DOOR_MUTANT_WORKFLOW` selects the workflow parsed by the two new checks; without it, the guard reads `.github/workflows/door-mutant.yml`. The selected file is parsed as YAML, so comments are ignored. The npm `yaml` package named in the task is not declared or installed in this checkout, so the guard uses the PyYAML parser already used by this repository's CI workflow validation; no dependency files were changed.

The throwaway copies below were written under `/tmp/ci-mutant-arm-fixforward.kF4QKH/`, never in the repository. `.github/workflows/door-mutant.yml` was not changed.

## Mutant 1: `push` removed

`door-mutant-no-push.yml` differs only by removing the `push:` entry; `workflow_dispatch:` remains. The command exited 1: the push-trigger check failed and the continue-on-error check stayed green.

```sh
DOOR_MUTANT_WORKFLOW=/tmp/ci-mutant-arm-fixforward.kF4QKH/door-mutant-no-push.yml node --test commons/test/ci-mutant-arm.mjs
```

```text
TAP version 13
# Subtest: a CI workflow runs the door-more-links mutant arm and fails the job when the arm misses the planted dead link
ok 1 - a CI workflow runs the door-more-links mutant arm and fails the job when the arm misses the planted dead link
  ---
  duration_ms: 2.59184
  type: 'test'
  ...
# Subtest: door-mutant.yml keeps the push trigger
not ok 2 - door-mutant.yml keeps the push trigger
  ---
  duration_ms: 1.247242
  type: 'test'
  location: '/tmp/crew-work-91RiFg/commons/test/ci-mutant-arm.mjs:46:1'
  failureType: 'testCodeFailure'
  error: |-
    /tmp/ci-mutant-arm-fixforward.kF4QKH/door-mutant-no-push.yml: on: is missing required trigger(s): push; it must include push and retain workflow_dispatch
    + actual - expected
    
    + [
    +   'push'
    + ]
    - []
    
  code: 'ERR_ASSERTION'
  name: 'AssertionError'
  expected:
  actual:
    0: 'push'
  operator: 'deepStrictEqual'
  stack: |-
    TestContext.<anonymous> (file:///tmp/crew-work-91RiFg/commons/test/ci-mutant-arm.mjs:50:10)
    Test.runInAsyncScope (node:async_hooks:214:14)
    Test.processPendingSubtests (node:internal/test_runner/test:1047:25)
    Test.processPendingSubtests (node:internal/test_runner/test:744:18)
    Test.postRun (node:internal/test_runner/test:1173:19)
    Test.run (node:internal/test_runner/test:1101:12)
    async startSubtestAfterBootstrap (node:internal/test_runner/harness:296:3)
  ...
# Subtest: door-mutant.yml cannot ignore a red mutant arm with continue-on-error
ok 3 - door-mutant.yml cannot ignore a red mutant arm with continue-on-error
  ---
  duration_ms: 0.234604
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
# duration_ms 80.878609
```

## Mutant 2: `continue-on-error` added

`door-mutant-continue-on-error.yml` differs only by adding `continue-on-error: true` to the step named `The detector still catches a planted dead link (MUTANT_MISSING_LINK=1 must fail)`. The command exited 1: the continue-on-error check failed and the push-trigger check stayed green.

```sh
DOOR_MUTANT_WORKFLOW=/tmp/ci-mutant-arm-fixforward.kF4QKH/door-mutant-continue-on-error.yml node --test commons/test/ci-mutant-arm.mjs
```

```text
TAP version 13
# Subtest: a CI workflow runs the door-more-links mutant arm and fails the job when the arm misses the planted dead link
ok 1 - a CI workflow runs the door-more-links mutant arm and fails the job when the arm misses the planted dead link
  ---
  duration_ms: 2.404558
  type: 'test'
  ...
# Subtest: door-mutant.yml keeps the push trigger
ok 2 - door-mutant.yml keeps the push trigger
  ---
  duration_ms: 0.513795
  type: 'test'
  ...
# Subtest: door-mutant.yml cannot ignore a red mutant arm with continue-on-error
not ok 3 - door-mutant.yml cannot ignore a red mutant arm with continue-on-error
  ---
  duration_ms: 0.850853
  type: 'test'
  location: '/tmp/crew-work-91RiFg/commons/test/ci-mutant-arm.mjs:53:1'
  failureType: 'testCodeFailure'
  error: |-
    /tmp/ci-mutant-arm-fixforward.kF4QKH/door-mutant-continue-on-error.yml: continue-on-error: true is forbidden on every job and step; found job mutant, step 4 (The detector still catches a planted dead link (MUTANT_MISSING_LINK=1 must fail)); a red mutant arm must fail the job
    + actual - expected
    
    + [
    +   'job mutant, step 4 (The detector still catches a planted dead link (MUTANT_MISSING_LINK=1 must fail))'
    + ]
    - []
    
  code: 'ERR_ASSERTION'
  name: 'AssertionError'
  expected:
  actual:
    0: 'job mutant, step 4 (The detector still catches a planted dead link (MUTANT_MISSING_LINK=1 must fail))'
  operator: 'deepStrictEqual'
  stack: |-
    TestContext.<anonymous> (file:///tmp/crew-work-91RiFg/commons/test/ci-mutant-arm.mjs:64:10)
    Test.runInAsyncScope (node:async_hooks:214:14)
    Test.processPendingSubtests (node:internal/test_runner/test:1047:25)
    Test.processPendingSubtests (node:internal/test_runner/test:744:18)
    Test.postRun (node:internal/test_runner/test:1173:19)
    Test.run (node:internal/test_runner/test:1101:12)
    async Test.processPendingSubtests (node:internal/test_runner/test:744:7)
  ...
1..3
# tests 3
# suites 0
# pass 2
# fail 1
# cancelled 0
# skipped 0
# todo 0
# duration_ms 76.744195
```
