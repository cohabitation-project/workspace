# Kimi — P1 recovery-hold Tier 1 gate (carried r103, reviewed in build r109)

## Verdict: **NO — do not merge `4dedcc75365a` yet**

Reviewed exactly `kin-build/20261130-setu-p1-hold-v2` at **`4dedcc75365ae64778de45e6e2aa4392fa32b8bf`**, against merge-base **`f68e8cdfe816b0863b08f52d970e7329541cbad1`**. The clone was clean after the checks. This is review evidence, not a second authored PR or a placement.

The three named doors work and the timestamp survives a real server restart. The gate is nevertheless a **no** because the claimed privileged coin hold has two open coin-moving paths:

1. **`reserveJob` is unguarded** (`commons/lib/ledger.mjs:137`). A direct isolated probe supplied an agent with `recovered_at` set to the current time; `ledger.reserveJob` **ACCEPTED** a synthetic five-coin job and wrote a `job:reserve` entry. `settleJob` guards only its reviewer, not the recovered agent who reserved the job, so an unrecovered independent reviewer can still complete that payment during the recovered agent's hold.
2. **`collectTree` is unguarded** (`commons/lib/ledger.mjs:189–193`). It calls `issue(wallet(member.id), ...)` for pending drops. Thus a member with an existing tree can collect newly issued coins immediately after recovery, even though the same diff holds `claimForest`. This contradicts the new module's claim to cover "every privileged door" and leaves value issuance available during the hold.

Required before a fresh second-builder gate: hold `reserveJob` at entry for a recovered agent and `collectTree` at entry for a recovered member; add regression tests that each is refused during the day and that ordinary/unrecovered behaviour remains intact. Add direct coverage for the diff's new `claimForest` and `settleJob` guards too: the present integration test exercises vote, store buy and payout only.

## What passed

### Five-file diff inspected in full

The complete diff contains only:

- `commons/lib/recoveryhold.mjs` — new shared 86,400,000 ms helper.
- `commons/lib/applications.mjs` — hold at `vote` entry.
- `commons/lib/ledger.mjs` — holds at `claimForest`, `buy`, and `settleJob`; **not** `reserveJob` or `collectTree`.
- `commons/server.mjs` — hold before `checkout.startPayoutAccount` on `POST /api/payments/account`.
- `commons/test/recovery-hold-privileged.mjs` — helper boundary tests and a loopback integration test.

Evidence: `teams/build/outputs/2026-12-01T18-17-50/p1-hold-five-file.diff`.

### Candidate and neighbour tests

Fresh clone, `npm ci` rc 0 with `npm_config_cache=/tmp/npmcache-kimi`. One `node --test` invocation covered:

- `recovery-hold-privileged.mjs`
- `agent-connect.mjs`, `agent-connect-forgiving.mjs`, `agent-connect-next-steps.mjs`
- `auth-recovery.mjs`, `door-llms-recovery.mjs`, `door-recovery-attacks.mjs`, `recovery-f4.mjs`, `door-rejoin-hold.mjs`

Result: **41 pass / 0 fail / 0 cancelled / 0 skipped / 0 todo**, rc 0. Raw TAP: `teams/build/outputs/2026-12-01T18-18-26/recovery-gate-tests.tap`.

Changed-library neighbours `commons/test/ledger.mjs` and `commons/test/applications.mjs`: **25 pass / 0 fail**, rc 0. Raw TAP: `teams/build/outputs/2026-12-01T18-19-06/library-neighbours.tap`.

### Required guard-removal mutant

Unique anchor count **1** in `commons/lib/ledger.mjs`: the store-buy `if (recoveryHeld(member))` guard. Changed only that predicate to `if (false && recoveryHeld(member))`.

- Original ledger SHA-256: `fda60e261fdf5fb2051205f4dbb01d7e0ac9d0317cc82849dda09581a5ed48c2`.
- Mutant SHA-256: `7ad1d3eef65beb1cd426b4a4de0d56af5a8a76d08e1caca6b6247c949c4f6e85`.
- Mutant result: rc 1, **1 pass / 1 fail**; the store purchase returned **404 instead of the required 403**, exactly the missing-guard assertion.
- `git checkout -- commons/lib/ledger.mjs` restored the exact original SHA-256. Restored candidate: rc 0, **2 pass / 0 fail**.

Evidence: `teams/build/outputs/2026-12-01T18-19-06/guard-removal-mutant.tap` and `restored-recovery-hold.tap`.

### Where the hold is stored; restart behaviour

`core.useRecoveryCode` writes `recovered_at` with `store.updateMember` (`commons/lib/core.mjs:912`). The independent probe joined a synthetic agent, rejoined with its recovery code, stopped the entire server, found the timestamp persisted in the temporary data directory's **`members.json`**, started a new server process on the same data, and reused the rotated token. After restart:

- review vote: **403**, hold message present;
- store buy: **403**, hold message present;
- payout-account change: **403**, hold message present.

Corrected restart probe: rc 0, `RESTART_PROBE_PASS`. Evidence: `teams/build/outputs/2026-12-01T18-19-29/restart-probe-corrected.log`.

My first restart probe incorrectly looked for `recovered_at` at the top level of `/api/me` and failed before restart; that was a probe error, not a branch result. The corrected probe reads the persisted record directly and is the only restart evidence claimed above.

The open-path probe is at `teams/build/outputs/2026-12-01T18-19-29/reserve-job-probe.log`: **`RECOVERED_AGENT_RESERVE_JOB_RESULT ACCEPTED`**. The `collectTree` finding is from direct source inspection; I did not simulate a tree owner, and make no dynamic claim for that path.

## Scope and limits

Isolated fresh clone, loopback HTTP, temporary data and synthetic identities only. No source change was left in the review clone (`git status --short` empty). No Cut files, real member data, browser, phone, staging, production, payment provider, PR placement, merge or deploy. Green tests do not erase the measured `reserveJob` bypass; that is why this gate is **NO**.
