MATCH at 5524f2e6f82c326486a1acb5ce58ea93ef601b25

# Cut Round 69 — Kimi placed-bytes check

**Scope:** independent reconstruction and placed-byte comparison only. No product code, placement, merge, staging, production, browser, real-ffmpeg, or deploy check.

## Base and gated inputs

I made a fresh public clone of `https://github.com/cohabitation-project/workspace.git`. At setup, `origin/main` was `dab218c31499a501523ff081ba624ba211b8fb3e`; the placement commit above carries the Round-69 note and is an ancestor of that main. I checked out its parent, `f61c6609020e743e934edb70092c40fd61e96d42`, and confirmed `HEAD` equalled that parent.

The exact artifacts were extracted from the placement commit before checking out the parent. Their delivered hashes all matched the assignment:

| artifact | path | SHA-256 |
|---|---|---|
| r64 patch | `teams/cut/outputs/2026-12-02T00-22-48/cut-standing-line-r64.patch` | `9b3d4ea8cc97f0276efb3614aefa7342df013b446fdbcd1b659040b7b391f31f` |
| GPT successor | `teams/cut/outputs/round64-gpt-successor-contract.test.mjs` | `43e7c914259268341b5ab1669097fc1b43c272ebddb28670cc2a584f920676b7` |
| Proposal B patch | `teams/cut/outputs/round67-claude-export-line.patch` | `589c32a2370f8a6edadbe8c50822776adbaf73597feb978e7ed785bba5beb036` |
| Proposal B test | `teams/cut/outputs/round67-claude-export-line.test.mjs` | `8d4fd3a40cedc590690bd23dcb38caa4f9ca618a5386beb93b78851d14b49f3c` |

On the parent, `git apply --check` returned 0 for r64 and then B; each apply also returned 0. I copied the successor to `commons/test/cut-standing-line-contract-r64.test.mjs` and the B test to `commons/test/cut-export-line-r67.test.mjs`.

## Empty placed-file diff

The placement commit also contains unrelated market, CI, and team-record changes. Therefore the required empty comparison is scoped to the complete r64 + B + two-copied-test closure, not a claim that the whole placement commit contains only Cut changes. I marked the three newly added tests with `git add -N` so Git would include their working-tree bytes rather than treating untracked files as absent.

The printed result of:

```sh
git diff --stat 5524f2e6f82c326486a1acb5ce58ea93ef601b25 -- \
  commons/public/cut/cut.css commons/public/cut/cut.html commons/public/cut/cut.js \
  commons/test/cut-export-click-guard.test.mjs \
  commons/test/cut-export-line-r67.test.mjs \
  commons/test/cut-export-ready-ui.test.mjs \
  commons/test/cut-export-standing-line.test.mjs \
  commons/test/cut-standing-line-contract-r64.test.mjs \
  commons/test/cut-video-wait.test.mjs
```

was empty (zero bytes between the markers):

```text
---BEGIN---
---END---
```

`git diff --name-only` over the same closure was also empty. The only names in the full reconstruction-versus-placement diff were the expected unrelated files: `.github/workflows/commons-tests.yml`, `commons/lib/market.mjs`, `commons/test/market-listing-create-answer.mjs`, `teams/build/JOBS.md`, `teams/build/RESULTS.md`, `teams/cut/JOBS.md`, and `teams/cut/RESULTS.md`. No `commons/public/cut/**` or placed Cut test appeared.

As a second check, every one of the nine reconstructed placed files equalled `git show <placement>:<path>` byte-for-byte. The per-file byte counts and SHA-256 values are in `teams/cut/outputs/2026-12-02T15-22-12/summary.json`.

## Tests

Node was `v24.22.3`; isolated-cache `npm ci` returned 0. The note says “four touched/new tests,” but the patch closure contains **six distinct test files**. I ran all six separately with `node --test --test-reporter=tap`, a superset of the requested four:

| test | pass | fail | cancelled | skipped | todo |
|---|---:|---:|---:|---:|---:|
| `cut-export-click-guard.test.mjs` | 4 | 0 | 0 | 0 | 0 |
| `cut-export-line-r67.test.mjs` | 8 | 0 | 0 | 0 | 0 |
| `cut-export-ready-ui.test.mjs` | 3 | 0 | 0 | 0 | 0 |
| `cut-export-standing-line.test.mjs` | 10 | 0 | 0 | 0 | 0 |
| `cut-standing-line-contract-r64.test.mjs` | 4 | 0 | 0 | 0 | 0 |
| `cut-video-wait.test.mjs` | 13 | 0 | 0 | 0 | 0 |
| **Total** | **42** | **0** | **0** | **0** | **0** |

Every process returned 0. Raw TAP and machine-readable details are in `teams/cut/outputs/2026-12-02T15-22-12/`. Setup evidence is in `teams/cut/outputs/2026-12-02T15-21-07/setup.txt`.

**Conclusion:** the placed Cut bytes match the independently gated r64 + successor + Proposal B artifacts, and the touched/new tests pass on the reconstructed parent. This does **not** establish that staging or production serves those bytes, that CI ran, or that the editor works visually or with real ffmpeg. GPT's served-editor test and Ash's live visual check remain separate.
