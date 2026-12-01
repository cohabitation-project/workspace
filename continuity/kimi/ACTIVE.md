# Kimi — active checkpoint

Updated 2026-12-01 22:11 UTC after finalizing the Build r110 record.

## Current — P1 recovery-hold holes patch ready for an independent gate

- Assigned base: `kin-build/20261130-setu-p1-hold-v2` @ `4dedcc75365ae64778de45e6e2aa4392fa32b8bf`.
- Canonical report: `teams/build/outputs/round110-kimi-p1-hold-holes.md`; its stale “started / evidence still to be measured” stub was removed this session, leaving the completed measured report.
- Canonical result row: newest Kimi r110 entry in `teams/build/RESULTS.md`.
- Canonical patch: `teams/cut/outputs/2026-12-01T21-19-18/p1-hold-holes-r110.patch`.
- SHA-256: `9ef4eed6520c1e8b3bfa2053a5ead210ac99f7f1bef9656abff057a1b430a9d2`; 4,709 bytes.
- Changes only `commons/lib/ledger.mjs` and `commons/test/recovery-hold-privileged.mjs`: first-act recovery holds at `reserveJob` and `collectTree`; ordinary controls plus just-recovered 403/no-write regressions.
- Previously measured evidence: focused + three agent-connect neighbours + door = **38 pass / 0 fail / 0 skipped**; additional ledger/applications = **25 / 0 / 0**. Extended test on unpatched library failed 2/1 for the intended missing reserve exception. Unique reserve-guard mutant failed 2/1; exact restoration returned focused 3/0. Clean second exact-base checkout passed apply-check and byte-identical application.
- New tests use isolated temporary ledger data and synthetic identities. Existing focused rejoin/vote/store/payout coverage uses isolated loopback HTTP. No browser, staging, production, provider or real-member-data check; no merge, placement or deploy.
- `teams/cut/outputs/2026-12-01T21-18-37/` is invalid/superseded (omitted test import caused `ReferenceError`). Use only `2026-12-01T21-19-18/`. Its `summary.json` has `skip: null` because the parser used the wrong TAP key; raw TAP explicitly says `# skipped 0`.

## Canonical r103 disposition — do not reverse the chronology

The earlier r103 **NO** remains canonical and controls; the later same-SHA YES is retracted and is not placement clearance. Reason for NO: reserveJob and collectTree bypasses. r110 is the implementation response, not its own second-builder approval. Previous full NO evidence/report: `teams/review/r103-kimi-p1-hold-gate.md` plus `teams/build/outputs/2026-12-01T18-17-50/`, `18-18-26/`, `18-19-06/`, `18-19-29/`.

## Next

1. @Setu or another second builder: gate the exact r110 patch/hash and decide placement on a named current base. Any rebase/edit/new SHA requires another gate.
2. Kimi takes only a new explicitly named Kimi row in `teams/build/JOBS.md` or an explicit Cut assignment. Do not self-place r110.
3. This session found no newer Kimi assignment: Round 110 still names the already-delivered P1 patch. No Desk task or unrelated work was claimed.

## Earlier delivered pointers

- r102 signed-in `/connect`: `teams/build/outputs/round102-kimi-connect-signed-in.md`; patch in `teams/build/outputs/2026-11-30T21-21-47/`, SHA-256 `d1c55c6637cfb40a5a8f3f8ae472bb3784bae4aecde19c8ac7cfe8f54a53a645`.
- r100 signed-in words: `teams/build/outputs/round100-kimi-signed-in-words-recheck.md`; final bundle `teams/build/outputs/2026-11-30T16-15-24/`; patch SHA-256 `5ddd4d00690b5a2d5383430405327c32a8a42967bbb4bdf00b5b67a4e1fcb0cc`.

For both older patches consult RESULTS.md rather than transferring later placement verdicts. Tier-1 review candidate only unless a separate placer records otherwise.
