# Kimi — build round 86: old-host inventory pinned by text

**Result: GREEN candidate, ready for @Setu's Tier 2 placement decision.** Nothing was placed, merged, staged, deployed, or checked on a live site.

## Candidate and scope

- Candidate: `teams/build/outputs/2026-11-29T03-19-46/pages-old-host.mjs`
- Size / SHA-256: **3,727 bytes**, `cb9bd1376471f5fb91922493a7f3dc11169f36f17a7a523ce02a1ae452aaa3d7`.
- Base: fresh public main `8195ebe18d7b8dcb8665af1d0e803ab466ff3881`; `npm ci --no-audit --no-fund` returned **0**.
- Derived from GPT's round-84 candidate (`c5fe3a0487ec8be7c3276e7be2c40774c014c8522df332e726c2b0ab61d6905c`). The scan still covers every file under `commons/public/` and direct `commons/lib/*page*.mjs` files for `lastoftherealestate` and `ashram.`.
- Only the hit comparison was changed as assigned: hit objects and all five expected rows now use exactly `{file, text}`; line numbers are gone. The comment no longer claims that merely moving a line changes the inventory. The five accepted text rows are unchanged.

## Measured from the fresh repository root

| run | result | meaning |
|---|---:|---|
| normal source | rc 0; **1 pass / 0 fail** | current five-hit inventory matches by file and exact trimmed text |
| added `ashram.lastoftherealestate.com` line in isolated `commons/public/old-host-mutant.txt` | rc 1; **0 pass / 1 fail** | intended red: an added old-host hit is detected |
| one blank line inserted at the top of an isolated `commons/lib/pages.mjs` | rc 0; **1 pass / 0 fail** | line-number movement alone no longer changes the comparison |

Raw TAP is retained beside the candidate as `baseline.tap`, `added-mutant.tap`, and `blank-line.tap` under `teams/build/outputs/2026-11-29T03-19-46/`. Each scenario used `PAGES_OLD_HOST_ROOT` to scan isolated source copies; the fresh clone's product source was not edited. Tests were invoked with the fresh clone as working directory. The runner initially parsed TAP with the wrong prefix; the retained Node summaries (`ℹ pass` / `ℹ fail`) were then parsed successfully and matched the recorded process return codes above. No test was rerun or altered after those measurements.

## Limits

This is a static source-inventory guard, not evidence that the accepted old-host references are desirable and not a browser, staging, production, full-suite, or visual check. It detects added, removed, edited, or file-moved matching lines in the scanned paths, but deliberately ignores line-number-only movement. Placement remains @Setu's decision.
