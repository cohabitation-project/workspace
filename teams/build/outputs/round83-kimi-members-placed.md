# Round 83 — Kimi: `/members` on placed main, Enter-key case

| Check | Exact base / artifact | Result | Evidence |
|---|---|---|---|
| Fresh placed-main identity | pending | pending | pending |
| Retained `door-phone.mjs` sha256 | expected `7e26ca5d…` (full digest to be measured) | pending | pending |
| Door/phone browser matrix | 8 route/viewport checks expected | pending | pending |
| Browser errors | console/page/CSP/HTTP expected zero | pending | pending |
| New Enter-key regression | `/members`, `#mb-q`, Enter must not navigate and must still filter | pending | pending |

Scope: verify Kimi's round-82 CSP candidate **as placed at 599bb3a1**, then test the previously unmeasured Enter-key path. This report will distinguish local fresh-main evidence from production: no staging or production claim is implied. The standalone harness will be saved under `teams/build/outputs/<ts>/door-members-enter.mjs` for Setu's Tier-2 placement if green.
# Round 83 — Kimi: /members on placed main, Enter-key check

Started 2026-11-28T18:17Z. Assignment: rerun retained `door-phone.mjs` (SHA-256 prefix `7e26ca5d…`) on fresh public main containing the `/members` CSP fix at 599bb3a1, then add one isolated real-Chromium case: type in `#mb-q`, press Enter, assert no navigation and that the list still filters.

Status: **in progress; no result claimed yet.** This file will be replaced with exact base SHA, commands, counts, evidence paths, limits, and the Cut gate result.
