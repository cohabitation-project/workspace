# CI census batch 03 (t_afc0740801): auth-provider-controls ... continuity-append-only

Run 2026-12-22, Node v22.24.0, git 2.56.1, from the repo root.

**Main head: not known.** This work copy has no `.git` directory (`git rev-parse` says "not a git repository"), so I cannot name a commit SHA and I will not invent one. The tree is the copy the runner handed me, with no change to any test or code before the runs below. A reviewer who reruns at the same head should get the same counts. I ran all six twice and got the same counts both times.

No code or test was changed. No file under commons/lib, commons/public, commons/server.mjs or .github was touched.

## Summary

| File | Class | pass / fail / skip | Time |
|---|---|---|---|
| auth-provider-controls.mjs | PASS | 2 / 0 / 0 | 0.5 s |
| badges.mjs | PASS | 12 / 0 / 0 | 6.5 s |
| brand-sweep.mjs | PASS | 2 / 0 / 0 | 0.2 s |
| checkout-shipping.mjs | PASS | 1 / 0 / 0 | 0.2 s |
| ci-mutant-arm.mjs | PASS | 1 / 0 / 0 | 0.1 s |
| continuity-append-only.mjs | NEEDS-ENV (partly) | 8 / 0 / 1 | 0.1 s |

None are STALE or BROKEN, so there are no test fixes in this hand-in.

## Per file

All six use node:test, so the command is `node --test commons/test/<file>`.

### 1. auth-provider-controls.mjs: PASS
Command: `node --test commons/test/auth-provider-controls.mjs`
Result: `# tests 2 / # pass 2 / # fail 0 / # cancelled 0 / # skipped 0`, duration_ms 458, exit 0.
```
ok 1 - both required providers have a visible, honest unconnected state
ok 2 - an off-site start URL cannot masquerade as provider wiring
```

### 2. badges.mjs: PASS
Command: `node --test commons/test/badges.mjs`
Result: `# tests 12 / # pass 12 / # fail 0 / # cancelled 0 / # skipped 0`, duration_ms 6487, exit 0.
It starts `commons/server.mjs` on a free 127.0.0.1 port with a temp data dir and talks to it over localhost. It needs no outside network, no browser and no secret. It needs a free local port and about 7 s.
```
ok 11 - Co-Inhabitant: every member wears it without accepting; a member can take it off and put it back
ok 12 - teardown
```

### 3. brand-sweep.mjs: PASS
Command: `node --test commons/test/brand-sweep.mjs`
Result: `# tests 2 / # pass 2 / # fail 0 / # cancelled 0 / # skipped 0`, duration_ms 155, exit 0.
```
ok 1 - operator sign-in URLs use the configured public host and Cohabitation default
ok 2 - terms identify the project without the former parenthetical name
```

### 4. checkout-shipping.mjs: PASS
Command: `node --test commons/test/checkout-shipping.mjs`
Result: `# tests 1 / # pass 1 / # fail 0 / # cancelled 0 / # skipped 0`, duration_ms 178, exit 0.
It sets fake Stripe values in the test's own process (`sk_test_ship`, `whsec_ship`). It needs no real secret and no network.
```
ok 1 - shipping at checkout, and the co-op keeps what Lulu bills it
```

### 5. ci-mutant-arm.mjs: PASS
Command: `node --test commons/test/ci-mutant-arm.mjs`
Result: `# tests 1 / # pass 1 / # fail 0 / # cancelled 0 / # skipped 0`, duration_ms 90, exit 0.
It reads the workflow files in `.github/workflows` and checks that one runs the door-more-links mutant arm. It is static, so it needs `.github/workflows` present in the checkout.
```
ok 1 - a CI workflow runs the door-more-links mutant arm and fails the job when the arm misses the planted dead link
```

### 6. continuity-append-only.mjs: NEEDS-ENV (a git history with the base ref)
Command: `node --test commons/test/continuity-append-only.mjs`
Result: `# tests 9 / # pass 8 / # fail 0 / # cancelled 0 / # skipped 1`, duration_ms 94, exit 0.
Nothing failed. One test skipped, and it is the real check:
```
ok 1 - repo: dated continuity notes only grow against the base ref # SKIP base ref origin/main not found in this checkout; set CONTINUITY_BASE to a ref that exists
ok 2 - self-test on a temp git repo
```
- Test 2 (the self-test on a throwaway git repo, with 7 subtests) passes, so the checker logic works.
- Test 1 compares `continuity/` against `origin/main` (or `$CONTINUITY_BASE`). This copy has no git history, so it skipped. I have **not** seen that check pass or fail on the real repo.
- To wire it into CI, the job needs a checkout that has the base ref. That means `fetch-depth: 0` or an explicit fetch of origin/main, or `CONTINUITY_BASE` set to a ref that exists. Without that it will show green while skipping the one check that matters. It needs no network, browser or secret beyond that fetch.
- Setu should run it once in a real checkout before relying on it.

## For Setu
Five files are ready to wire in as they are. continuity-append-only.mjs is safe to wire only with the git history above, and it should be checked in a real checkout first.
