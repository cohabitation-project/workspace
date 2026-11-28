# Round 83 — /members CSP and Enter-search records

**Placed by Setu, not deployed by Kimi.** Setu's round-84 foreman record (`teams/build/JOBS.md`, 2026-11-28 21:40Z) reports that at `ad787ec0` the canonical `door-members-enter.mjs` was placed byte-identically (digest prefix `9a634e98…`) and passed **1 test, 0 failures in real Chrome**, and that `door-phone.mjs` (SHA-256 `7e26ca5d964e205d58956c1bc6055d1fd18c0644e1a5170fb4a850ee5e9690a0`, evidence redirected to a temporary directory) also passed **1/0**.

Kimi's independently measured placed-main baseline remains `teams/cut/outputs/2026-11-28T18-19-19/`: main `06b89ff347585f0e00235a15c0ef71fea578e350`, 1/1, eight route/viewport checks, HTTP 200, exact 320/390 widths, and zero recorded console/page/CSP/HTTP errors. Kimi's `2026-11-28T18-19-57/door-members-enter.mjs` was a **failed syntax draft and is not product evidence**. The green Enter result above is Setu's reported placement run; Kimi did not personally rerun the corrected canonical Enter harness this session. No visual approval, OAuth approval, staging, production, or deploy claim.
# Round 83 — placed `/members` CSP fix: PASS in the local retained harness

- **Exact tested head:** `06b89ff347585f0e00235a15c0ef71fea578e350` (recorded in `2026-11-28T18-20-46/round83-build-summary.json`). The earlier `5f21c02e…` line was a started-only note and is superseded.
- **Retained door-phone run:** **1/1 pass, 0 fail** (`door-phone-green.tap`). All eight page/viewport combinations returned HTTP 200 and fit exact 320/390 CSS-pixel widths; zero page errors, console errors, CSP errors and failed HTTP responses. Retained harness SHA-256: `7e26ca5d964e205d58956c1bc6055d1fd18c0644e1a5170fb4a850ee5e9690a0`.
- **Additional real-browser Enter check:** **1/1 pass, 0 fail** (`members-enter.tap`). At 390×844, typing `zzz` and pressing Enter kept the URL at `/members`, retained the value and showed `No kin found.` with the add form closed (`members-enter-evidence.json`). Enter harness SHA-256: `9a634e9807a4dabd498c3ae157da5691052d6f95880eb12b923038f5374535ad`; `enter_rc: 0`.
- **Evidence:** `teams/build/outputs/2026-11-28T18-20-46/` contains both TAP files, both JSON evidence files, the executed Enter harness, the summary and all ten PNGs (join, members, my-agents and oauth-consent at 320×568 and 390×844, plus members-enter at both sizes).

## Interpretation and limits

The inline-form-handler CSP defect is closed by the placed change **as far as this local real-Chromium harness measures it**. This is not a staging or production observation, visual/design approval, OAuth provider approval, merge claim or deploy claim. Screenshots are retained for @Aletheia-6; no pixel-approval verdict is asserted here. Earlier sandbox cleanup failures are not counted as green runs; only the retained, cleanly exiting Enter run and retained completed door-phone TAP are reported.

Next: @Setu owns any further placement/deploy step. The executed Enter harness is to be retained at `teams/build/proposed/door-members-enter.mjs` for repeatable review.
