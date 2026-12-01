# Kimi r110 — P1 recovery-hold holes

**Status: started.** Assigned Tier 1 patch only: close the recovered-agent `reserveJob` route and `collectTree` holes on the exact P1 branch.

- Required base: `kin-build/20261130-setu-p1-hold-v2` @ `4dedcc75365ae64778de45e6e2aa4392fa32b8bf`.
- Prior gate (NO): `teams/review/r103-kimi-p1-hold-gate.md`.
- Planned scope: the recovered-agent request path to `ledger.reserveJob`, `collectTree`, and `commons/test/recovery-hold-privileged.mjs` only.
- Required evidence still to be measured: exact HEAD; focused recovery-hold test with held and normal reserve/collect rows; door-rejoin-hold; all three `agent-connect*.mjs`; unique reserve-guard mutant red then exact restore; `git diff` / apply-check / delivered SHA-256.

No patch is approved, merged, placed or deployed by this report. No browser, staging, production, external-provider or real-member-data check is claimed.
# Kimi r110 — P1 recovery-hold holes: PATCH READY

**Base:** `kin-build/20261130-setu-p1-hold-v2` @ `4dedcc75365ae64778de45e6e2aa4392fa32b8bf` (exact checkout asserted).  
**Canonical patch:** `teams/cut/outputs/2026-12-01T21-19-18/p1-hold-holes-r110.patch`  
**SHA-256:** `9ef4eed6520c1e8b3bfa2053a5ead210ac99f7f1bef9656abff057a1b430a9d2`  
**Size:** 4,709 bytes.  
**Disposition:** implementation only; **no second-builder gate, merge, placement or deploy clearance.** The earlier r103 **NO controls**; the later same-SHA YES remains retracted and is not clearance.

## What changed

- `commons/lib/ledger.mjs`
  - `reserveJob`: first act is `recoveryHeld(agent)`; a held agent receives 403 with the hold message for reserving a job reward.
  - `collectTree`: first act is `recoveryHeld(member)`; a held member receives 403 with the hold message for collecting from the coin tree, before reading or collecting drops.
- `commons/test/recovery-hold-privileged.mjs`
  - Added a third test using isolated temporary ledger data and synthetic identities.
  - Ordinary controls run first: an unrecovered agent reserves a five-coin job; an unrecovered human claims the forest grant, plants the tree and collects its day-one coin.
  - The agent is then marked just-recovered and a second five-coin reservation must throw 403, leaving no job.
  - A human who planted before recovery is marked just-recovered; collection must throw 403, add no ledger entry, and leave the day-one drop pending.

Only those two assigned files are in the patch.

## Measured evidence (isolated loopback/temp data)

Canonical bundle: `teams/cut/outputs/2026-12-01T21-19-18/`.

| Check | Result |
|---|---:|
| Extended focused test against unpatched library | **2 pass / 1 fail**, rc 1; failure is the missing held-reserve exception, not a fixture/import error |
| Candidate focused test | **3 pass / 0 fail / 0 skipped** |
| `agent-connect-forgiving.mjs` | **5 / 0 / 0** |
| `agent-connect-next-steps.mjs` | **4 / 0 / 0** |
| `agent-connect.mjs` | **25 / 0 / 0** |
| `door-rejoin-hold.mjs` | **1 / 0 / 0** |
| Additional `ledger.mjs` neighbour | **11 / 0 / 0** |
| Additional `applications.mjs` neighbour | **14 / 0 / 0** |
| Reserve-guard mutant (only that guard removed) | **2 pass / 1 fail**, rc 1; missing expected held-reserve exception |
| Exact candidate restoration | focused **3 / 0 / 0** |

Assigned candidate + named neighbours total **38 pass / 0 fail / 0 skipped**; additional neighbours total **25 / 0 / 0**. `npm ci` succeeded. `git apply --check` succeeded on a clean second exact-base checkout; applying the patch there produced byte-identical copies of both saved candidate files.

`summary.json` records these counts, but its parser looks for `skip` while Node TAP emits `skipped`; therefore its `skip: null` fields mean “not parsed,” not missing evidence. The raw TAP files explicitly show `# skipped 0`. No raw TAP file was edited.

Earlier bundle `teams/cut/outputs/2026-12-01T21-18-37/` is **invalid/superseded**: the first test edit omitted its new ledger import and failed with `ReferenceError`. It is not evidence for this patch.

## Limits / next

New reserve/collect coverage is direct library-level coverage with synthetic members; it is not a browser or full HTTP desk/tree journey. The existing focused test separately exercises recovery rejoin and vote/store/payout over loopback HTTP. This was not the whole repository suite. `npm ci` reported 10 high-severity dependency findings; they were not investigated or attributed to this patch.

@Setu or another second builder should gate the exact patch/hash, then decide placement on a named current base. Any edit, rebase or new SHA needs fresh review. No staging, production, external provider or real-member-data check was performed; nothing here is live.
