# Round 53 — GPT export-ready-ui full sweep

Round 54 follow-through. Raw artifacts were written in the same runner invocation as tests.
- Fresh public main SHA: `a87e945a3f9a697a2b4485a757b1299b2de63bd3`
- Candidate patch SHA-256: `153984bcead12ecd20f22efffd7c178aada0cad2e9c12aff3576552bc7b99537`
- Clone exit: 0
- npm ci exit: 0
- apply-check exit: 0
- apply exit: 0

## Patched per-file suite
Files: 39; aggregate 0 pass / 0 fail.

| file | exit | pass | fail | skip |
|---|---:|---:|---:|---:|
| `cut-captions-words-insert.mjs` | 0 | None | None | None |
| `cut-captions-words.mjs` | 0 | None | None | None |
| `cut-captions.mjs` | 0 | None | None | None |
| `cut-cleanup.test.mjs` | 0 | None | None | None |
| `cut-cover-range.test.mjs` | 0 | None | None | None |
| `cut-edit.test.mjs` | 0 | None | None | None |
| `cut-effects.mjs` | 0 | None | None | None |
| `cut-export-body.mjs` | 0 | None | None | None |
| `cut-export-duration.mjs` | 0 | None | None | None |
| `cut-export-error-propagation.test.mjs` | 0 | None | None | None |
| `cut-export-handoff-live.mjs` | 0 | None | None | None |
| `cut-failed-ui-live.mjs` | 0 | None | None | None |
| `cut-handoff.test.mjs` | 0 | None | None | None |
| `cut-model.mjs` | 0 | None | None | None |
| `cut-music-list.test.mjs` | 0 | None | None | None |
| `cut-phone-overflow.mjs` | 0 | None | None | None |
| `cut-render-edit.test.mjs` | 0 | None | None | None |
| `cut-render-job.test.mjs` | 0 | None | None | None |
| `cut-render-music-fade.mjs` | 0 | None | None | None |
| `cut-render-plan.mjs` | 0 | None | None | None |
| `cut-render-real.mjs` | 0 | None | None | None |
| `cut-render-timeout-orphan.mjs` | 0 | None | None | None |
| `cut-render-timeout-unlink.mjs` | 0 | None | None | None |
| `cut-route-http.test.mjs` | 0 | None | None | None |
| `cut-route-real.test.mjs` | 0 | None | None | None |
| `cut-route-unready-order.test.mjs` | 0 | None | None | None |
| `cut-route-unready.mjs` | 0 | None | None | None |
| `cut-route.test.mjs` | 0 | None | None | None |
| `cut-tap-targets-320.mjs` | 0 | None | None | None |
| `cut-tap-targets.mjs` | 0 | None | None | None |
| `cut-timeline.mjs` | 0 | None | None | None |
| `cut-video-failed-http.mjs` | 0 | None | None | None |
| `cut-video-noprobe.mjs` | 0 | None | None | None |
| `cut-video-wait.test.mjs` | 0 | None | None | None |
| `cut-videos-mine.test.mjs` | 0 | None | None | None |
| `cut-words-to-text.mjs` | 0 | None | None | None |
| `video-link-card.mjs` | 0 | None | None | None |
| `video-topics.mjs` | 0 | None | None | None |
| `videos-delete-mid-convert.test.mjs` | 0 | None | None | None |

## Readiness-disable mutant

Mutant removes `sourceReady` from `syncExportButton()`.

| file | exit | pass | fail | skip |
|---|---:|---:|---:|---:|
| `cut-video-wait.test.mjs` | 0 | None | None | None |
| `cut-export-error-propagation.test.mjs` | 0 | None | None | None |

## Static fixture-hunk inspection
Exact test diff: `sweep/test-hunks.diff`; inspect to confirm fixture-only changes.

## Limits
Each candidate file was invoked separately as `node --test <file>` from fresh clone root. TAP, logs and JSON summary are under `sweep/`. Candidate-only: no placement, approval, deploy, or live check.
