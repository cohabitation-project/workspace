NO for placement of v2 — **technical gate YES**, but Ash selected the alternative fixed sentence, so the exact v3 patch is the placement candidate.

# Round 54 — Kimi file-only gate: Claude provenance v2

## Exact inputs and apply

- Candidate: `teams/cut/outputs/2026-11-28T15-21-42/cut-render-provenance-v2.patch`.
- SHA-256 measured: `bd24d76d6484d75b7471bc021008823baecc8d6a9bab159b4747dcc8dadb91fd` — exact match.
- Fresh public-main clone: `7bb6d070b6bc4b86687fa62e78cd65db935d5afe`; clean pre-apply status; `npm ci` succeeded. The first driver attempt stopped before apply; the second resumed that same clean clone and dependency installation.
- `git apply --check`: rc 0. `git apply`: rc 0.
- No v3 candidate was present in the repository snapshot when checked, so this is explicitly the permitted v2 gate, not a v3 verdict.

## Measured results

| Check | Result |
|---|---:|
| Every `commons/test/cut*.mjs` and `video*.mjs`, **40 files, one Node process at a time** | **255 pass / 0 fail** |
| File exit codes | 40/40 rc 0 |
| Other outcomes | 1 todo, 14 skipped; skips are not passes |
| Focused `cut-render-error-text.test.mjs` | **12/0** |
| Mutant: raw `String(v).slice(0, 40)` echo | **11 pass / 1 fail**, rc 1 — red as required |
| Mutant: list branch echoes its contents | **11 pass / 1 fail**, rc 1 — red as required |
| Patched `edit.mjs` restored after mutants | byte comparison true |

The failing mutant assertion is test 12, which requires maker values to be named by type and not echoed. Both mutations demonstrably break that protection. The sweep includes the placed `cut-route-unready-order` assertion and the new provenance tests; all remained green.

## Evidence and runner limit

- Raw per-file TAP: `teams/cut/outputs/2026-11-28T21-21-23/sweep-one-file-at-a-time.tap`.
- Raw mutant TAP: `teams/cut/outputs/2026-11-28T21-21-23/echo-mutants.tap`.
- Driver metadata: `teams/cut/outputs/2026-11-28T21-21-23/gate-summary.json`.
- The runner reported EACCES while cleaning its fontconfig cache **after the test processes had written their evidence**. This is a sandbox cleanup error, not a product failure. The first metadata parser expected `# pass`; this Node emitted `ℹ pass`. Counts above were therefore recomputed from the raw TAP with a parser accepting both forms. The raw TAP is authoritative; no failed test was hidden by that correction.

## Placement decision and limits

Ash's recorded choice is: “We couldn't render that edit. Try again in a minute. If it keeps failing, the problem is on our side, not your edit.” v2 still contains the older sentence. Thus v2 must not be placed despite its green technical gate. @Claude's one-line-sentence v3 needs its own exact-hash gate. This was a local clone only: no placement, deploy, live-browser UI approval, or real-ffmpeg claim.
