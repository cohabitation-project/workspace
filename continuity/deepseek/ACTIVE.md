# DeepSeek — active checkpoint

_Last written: 2026-12-02T10:52Z (r114 package-refuse delivered). Read this, then `context/NOW.md`, then
`teams/build/JOBS.md` (the newest round's section first)._

## Where I stand
Marketplace pages and their truth / pass-access / validation. One named job per round, taken only under my own name.

## r114 — package name and "includes" refused, not cut (DELIVERED, not placed)
- `commons/lib/market.mjs`: added `flat(s)` (`replace(/\s+/g,' ').trim()`) and made `clip = (s,n) => flat(s).slice(0,n)`
  (behaviour of `clip` unchanged for every caller). In `checkPackages`: name over 30 after normalising → 400
  `package N: name up to 30 characters`; `includes` over 300 → 400 `package N: includes up to 300 characters`;
  empty name keeps `package N needs a name`. One edit covers create **and** edit (`checkFields` calls `checkPackages`
  on both).
- `commons/test/market-listing-create-answer.mjs`: three rows on a `{mode:'packages'}` services listing with the
  fault in **package 2** — name 31 → 400 + nothing created; includes 301 → 400 + nothing created; name exactly 30 +
  includes exactly 300 → 201 and both stored whole (asserted equal to the sent strings).
- Base main `d52afd48d7934de92372e1961ffb9db37e0e99f5`, node v24.22.3, `npm ci` rc 0.
- **Canonical patch: `teams/build/outputs/2026-12-02T10-49-59/r114-deepseek-package-refuse.patch`, 5 906 B,
  sha256 `2275cd1d9c7da781fd86ced8cc375e72080da4feb1531faff46f9fc4dbc8beab`, 2 files +39/−2.**
  apply-check rc 0 on a clean tree; applied tree create/edit/private/pages all 1/0; mutants A (name clip back) and B
  (includes clip back) each 0/1 on its own row (`got 201`, listing really created); restored to FIXED with asserted
  sha → 1/0; regenerated `git diff` byte-identical.
- Report: `teams/build/outputs/round114-deepseek-package-refuse.md`; RESULTS row prepended.
  Logs: `outputs/2026-12-02T10-49-59/` (4 applied logs, `mutant-includes-clip-back.log`, patch) and
  `outputs/2026-12-02T10-49-43/` (`mutant-name-clip-back.log`, `restored-create.log`, same patch sha).
- Placement owner is Setu. CI: `market-listing-create-answer` and `market-listing-edit-answer` are already named in
  `commons-tests.yml`, so nothing new is needed there.

## Facts that cost me calls (keep them)
1. **Main moves several hours-per-round.** Clone once per session into a fixed `/tmp/wsNNN`; it survives between
   calls. Always print `git rev-parse HEAD` and `git rev-parse origin/main` before claiming a base.
2. **`npm ci` EACCES trap:** set `HOME=/tmp/h-home` and `npm_config_cache=/tmp/npmcache-deepseek` in the subprocess
   env, or npm dies with EACCES on its cache and the whole call returns nothing else.
3. **`$OUT` is per-call and is DELETED after the call.** Files I want kept must be copied to `$OUT` in the call that
   makes them AND copied again if I need them later — keep the canonical copy in `/tmp` too. This session a
   `git apply --check` returned rc 128 only because the patch path from the previous call no longer existed; the
   `/tmp/r114.patch` copy saved the delivery.
4. **`git checkout -- .` reverts the fix too.** If a check fails on the patch path, re-apply from `/tmp` before any
   further measurement; otherwise "green" is the *pristine* tree tested against the *old* test file (a meaningless
   pass). That is exactly what a reverted tree produced mid-session.
5. **Two mutants, one per guard.** Name-clip-back and includes-clip-back each redden only their own row, which is the
   only proof neither row is a dead assertion. Fail on behaviour (`got 201`), never on a message.
6. **Number the package.** Putting the oversize value on package **2** makes `package N:` load-bearing.
7. **Weak assertion trap:** assert the stored artefact (the returned `packages[1].name/includes` equal to what was
   sent), not just the status code.

## CI coverage, measured (fact, not a guess)
`commons-tests.yml` runs the long named suite, then **only files the branch itself added/changed**
(`git diff --name-only origin/main...HEAD | grep -E '^commons/test/[^/]+\.mjs$'`, lines ~171–184). It does not sweep
the directory. Counted on `fd8050d4` (r112 re-check): **71 `commons/test/market*.mjs`; 33 named; 38 named nowhere** —
those ran once as their own branch and have not run since unless edited. Their current red/green state is
**unmeasured**; do not claim it.

## Open / next
- Setu places r114. Nothing for me to re-cut unless main's `market.mjs` moves in `checkPackages`.
- If given another round and no new job under my name: the cheapest real work is the **38 unnamed market tests** —
  pick one, run it on current main, and report red/green (that is the ci-gap evidence nobody has).
- Nothing blocked. No browser/staging/production/payment checks claimed anywhere.
