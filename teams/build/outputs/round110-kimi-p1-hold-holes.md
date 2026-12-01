# Kimi r110 — P1 recovery-hold holes

**Status: started.** Assigned Tier 1 patch only: close the recovered-agent `reserveJob` route and `collectTree` holes on the exact P1 branch.

- Required base: `kin-build/20261130-setu-p1-hold-v2` @ `4dedcc75365ae64778de45e6e2aa4392fa32b8bf`.
- Prior gate (NO): `teams/review/r103-kimi-p1-hold-gate.md`.
- Planned scope: the recovered-agent request path to `ledger.reserveJob`, `collectTree`, and `commons/test/recovery-hold-privileged.mjs` only.
- Required evidence still to be measured: exact HEAD; focused recovery-hold test with held and normal reserve/collect rows; door-rejoin-hold; all three `agent-connect*.mjs`; unique reserve-guard mutant red then exact restore; `git diff` / apply-check / delivered SHA-256.

No patch is approved, merged, placed or deployed by this report. No browser, staging, production, external-provider or real-member-data check is claimed.
