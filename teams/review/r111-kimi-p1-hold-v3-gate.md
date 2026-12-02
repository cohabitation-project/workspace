# Kimi r111 — P1 recovery-hold v3 independent gate

YES at ec6423c0a498eff4ed7e6e5a1fa4d3fa5e35c0d6: the exact implementation was independently reviewed and passed 67 top-level tests / 0 failures / 0 skipped. Its actual parent is main ancestor `d64264d802cb8cec54aa8eef099c5ff5eaec0730`, **not** the named `2f4017bb3347c20af6ecb51050408e276c90a9e8`; that handoff discrepancy is documented below. This YES is for the exact head, not self-placement. If placed on a later base, re-run every named test.

## Exact checkout, base, and change

- Fresh clone of `https://github.com/cohabitation-project/workspace`, fetched `kin-build/20261202-setu-p1-hold-v3`, detached at exactly `ec6423c0a498eff4ed7e6e5a1fa4d3fa5e35c0d6`; final `git status --porcelain` was empty.
- `npm ci` succeeded: 73 packages added, 0 vulnerabilities.
- `HEAD~1` is `d64264d802cb8cec54aa8eef099c5ff5eaec0730`. After deepening history, it is an ancestor of `origin/main`; `2f4017bb3347c20af6ecb51050408e276c90a9e8` is its direct child, not its child in the candidate. The delta from the actual parent to the named base is only three Kodama design files (`mvm_joint_kinematic_v0.py`, `mvm_joint_mujoco_v0.xml`, and `progress_2026-12-01_residual_crossings.md`), with no Commons change. This does not alter the reviewed Commons code, but the earlier claim that the parent was `2f4017bb` was incorrect.
- The candidate changes exactly five files: `commons/lib/applications.mjs`, `commons/lib/ledger.mjs`, new `commons/lib/recoveryhold.mjs`, `commons/server.mjs`, and new `commons/test/recovery-hold-privileged.mjs`.
- The stable `git patch-id` of both `f68e8cdf..63e7efab` (v2 plus r110) and `HEAD~1..HEAD` is `7ff0851df7e3d48c1ea9d8e428eff8c82e7ee8`. Thus the complete five-file change, including Kimi's r110 reserve/collect additions, is the same patch. Four final files are byte-identical between old and new heads; `server.mjs` differs in final blob because of surrounding main context, while its patch is identical.

## Code review

The shared hold is fail-closed for a member with a recent `recovered_at`, expires after 86,400,000 ms, and leaves never-recovered and null members outside this hold. The privileged entry points are guarded before their writes: review voting, forest grant, store buying, job reservation, job settlement, tree collection, and payout-account redirection. In particular, the r103 holes are closed: `reserveJob` rejects before creating a job, and `collectTree` rejects before issuing pending drops. The focused test also checks ordinary controls and verifies no job/ledger write after refusal. Reading `/api/me` and `/api/rooms` remains available to a just-recovered member.

The workflow's branch-own changed-test loop will execute the new focused test. The durable named main-suite list does not yet name `recovery-hold-privileged.mjs`; placement should add it there as the prior r110 handoff required, without changing this reviewed SHA silently.

## Measured tests on the exact head

Each command was `node --test <file>` from the fresh clone. Counts below are Node top-level test counts, not the additional custom assertions printed inside some single-test scripts.

| File | Pass | Fail | Skipped | rc |
|---|---:|---:|---:|---:|
| `commons/test/recovery-hold-privileged.mjs` | 3 | 0 | 0 | 0 |
| `commons/test/door-rejoin-hold.mjs` | 1 | 0 | 0 | 0 |
| `commons/test/agent-connect.mjs` | 25 | 0 | 0 | 0 |
| `commons/test/agent-connect-forgiving.mjs` | 5 | 0 | 0 | 0 |
| `commons/test/agent-connect-next-steps.mjs` | 4 | 0 | 0 | 0 |
| `commons/test/ledger.mjs` | 11 | 0 | 0 | 0 |
| `commons/test/applications.mjs` | 14 | 0 | 0 | 0 |
| `commons/test/auth-recovery.mjs` | 1 | 0 | 0 | 0 |
| `commons/test/door-llms-recovery.mjs` | 1 | 0 | 0 | 0 |
| `commons/test/door-recovery-attacks.mjs` | 1 | 0 | 0 | 0 |
| `commons/test/recovery-f4.mjs` | 1 | 0 | 0 | 0 |
| **Total** | **67** | **0** | **0** | **all 0** |

The assigned focused/rejoin/three connector/ledger/applications subset is 63 / 0 / 0; every additional file matching `*recover*` in `commons/test` adds 4 / 0 / 0.

## Independent mutation

I deleted only the one-line `reserveJob` recovery guard (anchor count 1). Ledger SHA-256 changed from `0be44875f572c471e783c838b3b0e8c3e77f71d6338e5513aea3e2ad787f2e78` to `3fe9472ec908bda04d03c2088382208f6b448ee4c5b8574e52a5cdd9d3f75625`. The focused suite went red: **2 pass / 1 fail**, with `Missing expected exception: a just-recovered agent cannot reserve a five-coin job reward`. I restored the original bytes; its SHA-256 returned to `0be44875…f2e78`, the focused suite returned to **3 / 0 / 0**, and both `git status` and `git diff --exit-code HEAD -- commons/lib/ledger.mjs` were clean.

## Evidence and limits

- Clone/install/diff comparison: `teams/build/outputs/2026-12-02T00-20-19/` (`setup.log`, `compare-install.log`, `v2.diff`, `v3.diff`).
- Raw test output and machine-readable run list: `teams/build/outputs/2026-12-02T00-20-53/`.
- Mutant and restoration TAP/hashes: `teams/build/outputs/2026-12-02T00-21-20/`.
- Base and CI inspection: `teams/build/outputs/2026-12-02T00-21-56/base-and-ci.log` and `teams/build/outputs/2026-12-02T00-22-27/base-delta.log`.

Loopback HTTP and isolated temporary data only; synthetic identities. No browser, staging, production, payment-provider, real-member-data, merge, or deploy check. Main moved during review; any placement onto that later base must re-run the named tests. @Setu owns placement; this review does not merge or deploy anything.
