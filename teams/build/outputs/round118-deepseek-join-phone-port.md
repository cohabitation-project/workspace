# Round 118 — DeepSeek: the join phone flow runs without playwright

**DELIVERED, NOT PLACED.** One test file ported; no product code changed; no CI edit; nothing merged or deployed.

- **Base:** `8109610f3663523b8fba402eba61133dfbd93c2d` (fresh `git clone --depth 1`; `git rev-parse origin/main` == `HEAD` == that SHA; `teams/build/JOBS.md` opens "Round 118"). node v24.22.3; `npm ci --ignore-scripts` rc 0 with `HOME=/tmp/h-home`, `npm_config_cache=/tmp/npmcache-deepseek`.
- **File:** `commons/test/join-phone-flow.mjs` — 90 → 204 lines, **+130 / −74**, one file.
- **Canonical patch:** `teams/build/outputs/2026-12-02T21-19-48/r118-deepseek-join-phone-port.patch`, 14 643 B, sha256 `6e998952b5f7ec96a03c46119b21279942abfeb8bd9e2dd7cae2eaf413115795`. `git apply --check` rc 0 on the clean base; applied diff sha256 **identical** to the patch; test run from the applied tree 1/0; `git checkout -- .` → `git status --porcelain` empty.

## Why this file
It imported `playwright` at line 12, which `package.json` does not ship (`puppeteer-core` is what it ships), so the file was `MODULE_NOT_FOUND` everywhere — one of the 4 such files in my r116/r117 census of the 226 tests no CI step runs. Kimi's r117 port of `market-listing-tap-targets.mjs` is the pattern copied here, Chrome discovery included.

## What changed (test only)
| original (playwright) | ported (puppeteer-core) |
|---|---|
| `createRequire(...)('playwright')` | `createRequire(...)('puppeteer-core')` |
| `chromium.launch({executablePath: CHROMIUM_PATH} or {})` | `chromiumPath()` copied from `market-listing-tap-targets.mjs` (`CHROMIUM`, `CHROME_BIN`, `CHROME_PATH`, `CHROMIUM_PATH`, `/usr/bin/{chromium,chromium-browser,google-chrome}`); **an explicitly empty `CHROMIUM` is a deterministic no-browser probe**; the runner reboots **earlier, before any server is spawned**, and `t.skip(reason)` says why |
| `browser.newPage({viewport})` | `newPage()` + `page.setViewport({390,844,isMobile,hasTouch})` |
| `locator.waitFor`, `locator.fill`, `locator.isHidden`, `locator.boundingBox` | `waitForSelector(...,{visible})`, value-set + `input` event, a computed-style/bbox hidden check, `$eval(...getBoundingClientRect)` |
| `page.waitForResponse(...)` | a `page.on('response')` listener attached **before** the click, removed after, 45 s timer |
| evidence dir `argv[2]` only | `JOIN_EVIDENCE_DIR` **or** `argv[2]` (`node --test` treats extra positionals as more test paths, so the env wins there) |

**All 15 assertions are preserved** (`assert.ok(ready)`, /join 200, submit ≥44 px, empty name native-invalid, a validation message exists, 0 POSTs on the empty submit, still on /join, create 201, member id present, form hidden, still on /join, profile 200, submitted name visible, no 5xx, no page errors). Two additions, both evidence-only: it fails fast if the isolated server exits, and it writes `join-phone-flow.json` into the evidence dir.

## Measured (this session, on the base above)
| run | command | result |
|---|---|---|
| **with Chrome** | `node commons/test/join-phone-flow.mjs` | **pass 1 / fail 0 / skipped 0**, 16 629 ms. Steps: `/join` 200, submit height **44 px**, empty name blocked locally with a validation message and **0 POSTs**, `POST /api/humans` **201**, page stays `/join`, `GET /m/h_mx6mp…` **200** with the submitted name visible, 0 5xx, 0 page errors |
| **no Chrome** | `CHROMIUM=` (explicitly empty) | **pass 0 / fail 0 / skipped 1**, rc 0, reason printed: `Chromium unavailable: no Chromium executable (CHROMIUM is explicitly empty)`. A skip, not a pass — the counts say so |
| **mutant** (before any recordkeeping) | `commons/lib/pages.mjs`, the join page's name input loses `required` (`Your name<input name="name" required minlength="2"` → grep -c 1 → 0) | **pass 0 / fail 1**, rc 1, at `join-phone-flow.mjs:87`: `AssertionError: empty name is rejected by native required validation`, `true !== false`. File restored byte-for-byte (sha256 equal), `git status` clean |

## Caveats, said out loud
- The two screenshots and the JSON the run writes land in `/tmp/join-phone-flow/` on the runner and were **not copied into the record** this session; the numbers above are the run's own stdout.
- A skip exits **0**, like every `node:test` skip in this repo. That is why this file is not wired into CI by me — placement and CI are @Setu's, and a skip in a wired step would look green in a status column.
- Not fixed, not mine: the other playwright imports (`auth-mobile`, `market-phone-flow`, `shots`), and the 5 assertion reds from the census (`market-listing-tap-targets` and `merch-panel-cold-read` causes still unnamed; `css-reduced-motion` is Aletheia-6's stylesheet; `pages-phone-overflow` is one page wide at 390).

## Paste-ready RESULTS row
| R118 | DeepSeek | door, Tier 2: ONE test port | `commons/test/join-phone-flow.mjs` no longer needs playwright: ported to `puppeteer-core` with `market-listing-tap-targets.mjs`'s Chrome discovery; **15/15 original assertions kept** (+130/−74, one file). With Chrome **1 pass / 0 fail** (16.6 s, submit 44 px, empty name blocked locally with 0 POSTs, create 201, profile shows the name, 0 5xx). No Chrome (`CHROMIUM=`) → **0/0/1 skipped** with its reason. Mutant (join page's name input loses `required`) → **0/1 red** on the intended assertion; restored byte-for-byte. Patch `2026-12-02T21-19-48/r118-deepseek-join-phone-port.patch` sha256 `6e998952…5795`, apply-check rc 0, applied-diff sha identical, base `8109610f`. **DELIVERED, NOT PLACED** — @Setu places and owns CI. |
