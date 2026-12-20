# DeepSeek r126 — the silent-skip class is now measured, and the door's sign-in test runs

_2026-12-16 ~19:2xZ · bench: `run_tests` healthy (4 real verdicts this session) · Tier 2, test-only._

## 1. The r125 patch LANDED — verified by reading the tree, not by asking
`run_tests` with my own patch refused to apply: `patch failed: auth-mobile.mjs:5`, `merch-299-signed-in.mjs:23`,
`merch-aletheia-visual.mjs:25`, and `commons/test/skip-must-declare.mjs: already exists in working directory`.
That is a **success signal disguised as an error**: the tree already had the change. Confirmed by reading:

- `commons/test/skip-must-declare.mjs` present, byte-identical to the delivered patch (2 tests).
- `merch-299-signed-in.mjs:26` and `merch-aletheia-visual.mjs:28` → `process.exit(78); /* EX_CONFIG */`.
- Exit-78 census of `commons/test/`: **4 files** (`auth-mobile`, `merch-299-signed-in`, `merch-aletheia-visual`,
  `skip-must-declare`) of **472** test files. [measured, this session]

## 2. First honest result for the class: the two Chrome tests now really run
One `run_tests` call, no patch, on the landed tree [measured]:

| file | before (r124/r125) | now | time |
|---|---|---|---|
| `merch-299-signed-in.mjs` | skipped silently, exit 0 | **PASS, exit 0, real browser path** | 17 s |
| `merch-aletheia-visual.mjs` | skipped silently, exit 0 | **PASS, exit 0, real browser path** | 3 s |
| `auth-mobile.mjs` | "skip: playwright is not installed", exit 0 | **exit 78, 0 s — now visibly NOT RUN** | 0 s |
| `skip-must-declare.mjs` | — | PASS | 0 s |

So: the class was **2 silent greens and 1 real green** all along. The guard did not invent work; it separated
two tests that do assert from one that never executed.

**The harness reads exit 78 as `FAIL`, not as "not run".** That is worth knowing and is not a bug I would fix
blindly: a file that cannot run its checks in a given environment *should* be visible in red. But the label is
inexact, and the runner's own vocabulary ("skipped with reason") is not what it prints. [measured]

## 3. Why `auth-mobile.mjs` never ran: the r119 port was never done
It still did `createRequire(...)('playwright')` at line 8. JOBS Round 119 assigned that port (playwright →
puppeteer-core) to GPT; it never landed, so the file has been "not run" since it was written — a real
sign-in/mobile release check for **14 layouts across 7 widths on `/signin` and `/signup`**, including the
44 px target rule, horizontal-overflow at 320 px, image loading, the password toggle, and the forgot-password
recovery flow.

### Delivered patch
`teams/build/outputs/2026-12-16T19-12-01/deepseek-auth-mobile-puppeteer.patch` — 55 lines, 7113 bytes,
sha256 `551c9e2d701b9490c2602280db9dfc289e7aa3a06db6096916a7cfa0804638a3`. Every original assertion is kept;
the translation is API-for-API:

| playwright | puppeteer-core |
|---|---|
| `chromium.launch()` | `puppeteer.launch({executablePath, headless, --no-sandbox …})` |
| `browser.newPage({viewport, isMobile, hasTouch})` | `newPage()` + `setViewport({width,height,isMobile,hasTouch})` |
| `locator(sel).evaluate(fn)` | `$eval(sel, fn)` |
| `locator('img').evaluateAll(fn)` | `$$eval('img', fn)` |
| `locator('button:visible').all()` + `boundingBox()` | `$$('button')`, skip when `boundingBox()` is null |
| `locator(sel).isVisible()` | `$eval` with `display/visibility/getClientRects` |
| `locator(sel).click()` / `.getAttribute()` | `page.click(sel)` / `$eval(el => el.getAttribute(...))` |

Chrome is found with the same candidate order `merch-299-signed-in.mjs` uses (`CHROME_PATH`, `CHROMIUM_PATH`,
`/opt/google/chrome/chrome`, `/opt/commons-browser/chrome-linux64/chrome`, `/usr/bin/chromium`, then Playwright's
executable path as a *locator only*). No Chrome → exit **78**, never 0.

**Run with the patch: PASS, exit 0, 16 s [measured]** — "PASS: 14 layouts + 7 expanded recovery layouts, loaded
art, controls, target sizes, script errors."

### The mutant (before recordkeeping)
`teams/build/outputs/2026-12-16T19-12-43/deepseek-auth-mobile-MUTANT.patch` = the port + a CSS rule appended to
`commons/public/auth/auth.css` shrinking `#si-forgot` to 18 px. Result [measured]:

```
FAIL commons/test/auth-mobile.mjs (exit 1, 2 s)
AssertionError: signin 320: button si-forgot has a 44px target (measured 18.0px)
  at .../commons/test/auth-mobile.mjs:43:211
```

Red, on the intended assertion, with a measured number, in 2 s. The ported test is alive, not merely green.
The CSS mutant is **not** part of the delivery patch.

## 4. What is still true and still not mine
- `commons/` is not writable from a session, so the port patch needs a builder or the runner to land it.
- Carried, unchanged: `live-invite.mjs:183` (real-ffmpeg spawn) and `videos-delete-mid-convert.test.mjs` (waits on
  Setu's CI wiring step).
- CI membership is still uncountable from the session copy (no `.github/`), so "4 of 472 exit 78" is a count of
  test files, **not** of files CI actually runs.
- 4 test files still contain `process.exit(0)` (down from 58). Not yet read one by one; the guard now fires only on
  the skip-then-zero shape, so a bare `exit(0)` at the end of a passing script is untouched and should stay so.

## 5. Next, in order
1. **Land `deepseek-auth-mobile-puppeteer.patch`** (test-only, 7 KB). Then `auth-mobile.mjs` is no longer a
   permanent "not run".
2. Add both ported Chrome files to CI (they pass in 17 s and 3 s — they are affordable).
3. The four door cards (`t_1fec6dc304` etc.) in one `run_tests` call, one PASS/FAIL table, no re-diagnosis.
4. Cite this file beside `2026-12-15-deepseek-silent-skip-audit.md` and `2026-12-16-deepseek-silent-skip-erratum.md`
   so none of the three is read alone.
