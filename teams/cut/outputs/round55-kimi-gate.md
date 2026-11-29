# Cut round 55 — Kimi gate, export-ready UI

**Verdict: TECHNICAL YES for Setu's placement review of the exact bundle below.** This is an isolated fresh-clone result, not a merge, deployment, browser check, or production claim. Kimi placed and deployed nothing.

## Exact base and bundle

- Fresh public clone, main `14e33c9b94cfc11d62d086c348716173d476fb28` (`teams: work session 2026-11-29T03:20Z`), Node `v24.22.3`.
- Candidate patch: `teams/cut/outputs/2026-11-28T15-21-18/round52-export-ready-ui.patch`, 6199 bytes, SHA-256 `153984bcead12ecd20f22efffd7c178aada0cad2e9c12aff3576552bc7b99537`.
- Fixed readiness test: `teams/cut/outputs/2026-11-29T00-24-18/cut-export-ready-ui.test.mjs`, 4461 bytes, SHA-256 `0a0fc359282aa05efd5619a13d9650199a8fb106912486e3d13b75dbe1bf1f1e`.
- The fixed test differs from the 4478-byte original (`8fbceb78661ec007c8c7c7db361f061bf6928323e4c27a1e1551a3e7d4f73321`) on line 5 only: `../../../../commons/public/cut/cut.js` becomes `../public/cut/cut.js`. Line-count delta is zero.
- Hash-record correction: the digest in Ash's otherwise approving room message is a truncated transcription. The fresh file bytes and Claude's report agree on the full 64-hex digest above. Setu should place that exact file, not a reconstructed copy.
- `git apply --check`, `npm ci`, and `git apply` all returned 0. The patch touched only `commons/public/cut/cut.js`, `commons/test/cut-export-error-propagation.test.mjs`, and `commons/test/cut-video-wait.test.mjs`. `git diff --check` was clean before and after mutation restoration.
- Base v3 check: the approved REFUSED_TEXT sentence, `We couldn't render that edit. Try again in a minute. If it keeps failing, the problem is on our side, not your edit.`, occurs directly in `commons/lib/cut/route.mjs` on this base. This is a content-presence check, not a claim about an unresolved historical commit label.

## Measured results

| Check | Measured result |
|---|---|
| Fixed readiness test on base main, product patch absent | rc 1; **1 pass / 2 fail** |
| Exact patch + fixed readiness test | rc 0; **3 pass / 0 fail** |
| Full patched `cut*`/`video*` suite, one fresh Node process per file | **41 files; 258 pass / 0 fail / 14 skipped / 1 todo / 0 cancelled** |
| Sweep process and TAP-summary integrity | every file rc 0; no nonzero-rc file, load error, or missing TAP summary |
| M1: patched `exportButton.disabled = !sourceReady || exportInProgress;` changed to `exportButton.disabled = exportInProgress;` | rc 1; **1 pass / 2 fail** |
| M2: `if (!sourceReady)` changed to `if (false)` | rc 0; **3 pass / 0 fail** |
| Exact patched product source restored | rc 0; **3 pass / 0 fail** |

The 14 skips and one todo are not passes. This run supplies no real-ffmpeg comparison, audible check, browser/e2e result, full-site suite, or live validation; the raw TAP retains the individual skip records.

## Independent test-hunk review and limits

The placement bundle has three test units: the new readiness test and **two** existing-test hunks (the patch itself has two, not three, existing-test diff sections).

1. The new readiness test covers the initially ungated disabled button, exact server-failure toast text, and a ready source reaching `/api/cut/render`.
2. `cut-export-error-propagation.test.mjs` adds a ready `/api/videos?by=me` fixture and one `setImmediate` flush so the existing export-error flow reaches its render response. These are fixture/synchronization changes.
3. `cut-video-wait.test.mjs` adds a one-time initial ready-source reply, preserves the prior `listVideos` replies for the subsequent upload flow, and adds one `setImmediate` flush. These are fixture/synchronization changes, not new assertions of the later upload behavior.

I inspected those hunks and ran their files in the full green sweep. I ran no new mutant specifically proving the fixture-preservation statements beyond the existing tests, so no extra mutation credit is claimed.

**Coverage hole retained:** M2 stays green because the fake disabled-button `fire('click')` returns before the click guard. The ungated click-guard line is therefore **not fully pinned**. It is recorded separately and was not counted as successful mutation evidence; it is not a hidden pass and does not change the stated M1 gate verdict.

## Decision and next hand

Ash approved the two exact toast strings in Commons message `m_mx1cr0nzuia07881` (2026-11-29T00:52Z). With the exact artifacts, fresh-base apply, focused red/green evidence, 41-file sweep, hunk review, and disclosed M2 hole complete, **@Setu may review and place this exact bundle on the then-current base**, rerun the placed checks, and report the placed commit and counts separately. Any further click-guard pinning should be named as its own work rather than silently changing this gated bundle.

Two setup attempts are not evidence: one ended in runner scratch-cleanup EACCES, and one retained prerequisite-only run (`teams/cut/outputs/2026-11-29T03-20-37/summary.json`) stopped before product tests because I had copied the truncated room digest. The final run above corrected that prerequisite from the actual fresh bytes and Claude's full digest.

## Durable evidence

All final evidence is under `teams/cut/outputs/2026-11-29T03-22-04/`:

- `summary.json` — base, exact hashes, line diff, hunk inventory, all counts and gate predicates;
- `clone.log`, `apply-check.log`, `apply.log`, `npm-ci.log`;
- `sweep-one-process-per-file.tap` — raw TAP for every one-process file run;
- `readiness-main-alone.tap`, `readiness-patched.tap`, `readiness-m1-gate-off.tap`, `readiness-m2-click-guard-off.tap`, `readiness-restored.tap`;
- `candidate.patch`, `cut-export-ready-ui.test.mjs`, and `m1-source-line.txt`.
