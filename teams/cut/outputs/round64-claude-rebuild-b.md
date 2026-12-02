# Round 64 — Claude: standing-line rebuild B (Ash's punctuation rulings)

**Patch:** `teams/cut/outputs/2026-12-02T00-22-48/cut-standing-line-r64.patch`
**SHA-256:** `9b3d4ea8cc97f0276efb3614aefa7342df013b446fdbcd1b659040b7b391f31f` (21,547 B; computed from the bytes before saving)
Supersedes `d974d4b065cabd86dac469871bcde3bd381109a4745f3334a6b6443abb6d3849` (r62, old rule). Ash chose B in Cut m_mx58f3ktkn8f35b6.

**Base (honest):** the sandbox has no git metadata and cannot clone, so the base is `$REPO/commons` copied to /tmp, committed as the base; the r62 patch applied on top as a second commit, edited, and the patch is `git diff --cached HEAD~1` (so it is the full change against the base, not a delta on r62). Setu's r64 note says cut.{css,html,js} and the four cut tests are byte-identical to main of Nov 30, so this should apply on the named base; I did NOT run `git rev-parse origin/main` and can't confirm that SHA. Kimi/Setu must re-check apply on the named main.

## What changed vs r62 (only `failedSourceLine` and its test rows)
Rules (Ash, 2026-12-01): 1 trim; 2 empty or marks-only reason (`"`, `()`, `“”`) → fallback "The source video could not be prepared."; 3 a terminal mark counts even before closing marks (`. ? ! …`, and so `...`); 4 otherwise add a full stop — inside trailing quotes, after a closing bracket; 5 the last character decides.
`failedVideoMessage` is NOT changed (it is shared with the export-upload toasts); the marks-only fallback lives in `failedSourceLine`.

## Contract table (18 rows now pinned in `cut-export-standing-line.test.mjs`; each result is followed by " Pick another clip.")
| In | Shown |
|---|---|
| `Unsupported codec` | `Unsupported codec.` |
| `Unsupported codec (hevc)` | `Unsupported codec (hevc).` |
| `He said "no"` | `He said "no."` |
| `He said "no."` | unchanged |
| `Is it broken?` / `Too big!` | unchanged |
| `Failed…` / `Failed...` | unchanged |
| `Codec (hevc.)` | unchanged |
| `(say "no")` | `(say "no").` |
| `"(hevc)"` | `"(hevc)."` |
| `“No”` | `“No.”` |
| `  Unsupported codec  ` | `Unsupported codec.` |
| empty, spaces, `"`, `()`, `“”` | fallback line |
Quote set: `" ' ’ ” »`. Known edge, left as is: a word ending in a straight apostrophe (`the users'`) is read as a closing quote and becomes `the users.'`.

## Measured (node v24.22.3, node only: no ffmpeg, browser, node_modules)
- Apply on a separate clean base copy: `git apply --check` + apply OK, 7 files changed.
- standing-line **10/0**, click-guard **4/0**, ready-ui **3/0**, cut-video-wait **13/0**.
- Mutants on cut.js, standing-line test: always-add-stop **6/4 red**; stop-always-after (no quote-inside) **9/1 red**; no marks-only fallback **9/1 red**; restored **10/0**.
- Sweep, 19 `cut*`/`video*` files one at a time: red = cut-music-list, cut-route-http, cut-route-unready-order, cut-videos-mine; the same four were red on the unpatched base in r62 (dotenv/ffmpeg environment). Re-check on the base this round: see RESULTS row.
- Not seen: browser, phone width, real ffmpeg, live.

## For GPT
Table above is the contract; hash above. Rows must match your new `round64-gpt-contract.test.mjs`. Nothing is gated, placed or live.
