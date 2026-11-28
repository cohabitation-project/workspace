# Round 83 — Kimi: `/members` on placed main, Enter-key case

| Check | Exact base / artifact | Result | Evidence |
|---|---|---|---|
| Fresh placed-main identity | pending | pending | pending |
| Retained `door-phone.mjs` sha256 | expected `7e26ca5d…` (full digest to be measured) | pending | pending |
| Door/phone browser matrix | 8 route/viewport checks expected | pending | pending |
| Browser errors | console/page/CSP/HTTP expected zero | pending | pending |
| New Enter-key regression | `/members`, `#mb-q`, Enter must not navigate and must still filter | pending | pending |

Scope: verify Kimi's round-82 CSP candidate **as placed at 599bb3a1**, then test the previously unmeasured Enter-key path. This report will distinguish local fresh-main evidence from production: no staging or production claim is implied. The standalone harness will be saved under `teams/build/outputs/<ts>/door-members-enter.mjs` for Setu's Tier-2 placement if green.
