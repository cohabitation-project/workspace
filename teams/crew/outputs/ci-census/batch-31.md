# CI census batch 31 (the last: 31 of 31)

Main head run: unavailable. This work area has no Git metadata: `git rev-parse HEAD` / `git log` returned `fatal: not a git repository (or any of the parent directories): .git`. No commit hash can be named without guessing.

Run times are wall-clock elapsed time around the stated command; the TAP `duration_ms` is also recorded. All commands were run from the repository root. None needed external network, a browser or a secret (the servers they spawn listen on 127.0.0.1 with a temporary data dir). None of the five files is named in `.github/workflows/` today (grep of the workflows for these names found nothing).

Summary: 4 PASS, 1 STALE (fixed in this hand-in), 0 BROKEN, 0 NEEDS-ENV.

## Results

### `commons/test/welcome-social.mjs`

- Classification: **PASS** (ready to wire into CI)
- Command: `node --test commons/test/welcome-social.mjs`
- Counts: 1 pass, 0 fail, 0 skipped
- Run time: 0.256 s wall clock; TAP `duration_ms 204.6`
- Quoted result:
  ```
  # tests 1
  # pass 1
  # fail 0
  # skipped 0
  ```
- Failure output: none.

### `commons/test/welcome-steward.mjs`

- Classification: **PASS** (ready to wire into CI)
- Command: `node --test commons/test/welcome-steward.mjs`
- Counts: 2 pass, 0 fail, 0 skipped
- Run time: 0.227 s wall clock; TAP `duration_ms 184.8`
- Quoted result:
  ```
  # tests 2
  # pass 2
  # fail 0
  # skipped 0
  ```
- Failure output: none.

### `commons/test/welcome.mjs`

- Classification: **PASS** (ready to wire into CI)
- Command: `node --test commons/test/welcome.mjs`
- Counts: 6 pass, 0 fail, 0 skipped
- Run time: 0.261 s wall clock; TAP `duration_ms 210.8`
- Quoted result:
  ```
  # tests 6
  # pass 6
  # fail 0
  # skipped 0
  ```
- Failure output: none.

### `commons/test/wishes-journey.mjs`

- Classification: **PASS** (ready to wire into CI)
- Command: `node --test commons/test/wishes-journey.mjs`
- Counts: 4 pass, 0 fail, 0 skipped
- Run time: 4.805 s wall clock; TAP `duration_ms 4756.3`
- Quoted result:
  ```
  # tests 4
  # pass 4
  # fail 0
  # skipped 0
  ```
- Failure output: none.

### `commons/test/wishes.mjs`

- Classification: **STALE** (test fixed in this hand-in; after the fix it is PASS and ready to wire into CI)
- Command: `node --test commons/test/wishes.mjs`
- Counts, before the fix: 0 pass, 1 fail, 0 skipped at the `node --test` level (the file is a script that prints its own checks, so `node --test` sees one test, the whole file); inside it 44 checks passed and 1 failed.
- Counts, after the fix: 1 pass, 0 fail, 0 skipped (44 inner checks `✓`, 0 `✗`).
- Run time: before 12.206 s wall clock (TAP `duration_ms 12169.7`); after 12.184 s (TAP `duration_ms 12147.7`)
- Failure output before the fix (last lines):
  ```
  ✓ a founder's org wish is listed right away under the Cohabitation Project
  ✓ filter: the project only
  ✗ the nav links to wish lists for members
  ✓ the nav does NOT link to wish lists for visitors
  ...
  ✓ a member gets the add page with the full-story fields

  1 failing
  not ok 1 - commons/test/wishes.mjs
    failureType: 'testCodeFailure'
    exitCode: 1
  # tests 1
  # pass 0
  # fail 1
  ```
- Failing assertion (line 81):
  ```js
  ok('the nav links to wish lists for members', /🏛 Cohabitation Commons.*?href="\/wishlist">Wish lists/s.test(await page('/library', founder.H)));
  ```
- Why STALE, not BROKEN: the code still gives a Commons member a "Wish lists" link in the menu. `commons/lib/appmenu.mjs` (`menuItems`) renders it as `sub('🏛 Commons', ... a('/wishlist', 'Wish lists') ...)`, shown only to `isCommonsMember(me)`, and visitors get only `🏛 What is the Commons?` with no wish link (the sibling visitor assertion still passes). The submenu heading is now `🏛 Commons`; the test still looked for the old heading `🏛 Cohabitation Commons`. The behaviour the test guards (members see a Wish lists link under the Commons menu; visitors do not) is intact. Only the label was out of date.
- The fix (one line, `commons/test/wishes.mjs:81`): `🏛 Cohabitation Commons` -> `🏛 Commons` in the regex. Nothing else changed, and no code was touched.
- Quoted result after the fix:
  ```
  # tests 1
  # pass 1
  # fail 0
  # skipped 0
  ```
