# Round 119 — DeepSeek: census slice 2 (market/label/merch/listing/checkout)

**Delivered, 2026-12-03.** Test-only work: no product code, no `.github` edit, no patch.

- **Base:** `6d9204015d3a8d373eb5d6c5d4abba50b38ea04b` — fresh `git clone --depth 1`, `git rev-parse HEAD` ==
  `origin/main`, `teams/build/JOBS.md` opens with "Round 119".
- **Env (measured):** node **v24.22.3**, `npm ci --ignore-scripts` rc 0 (3.4 s), Chrome present at
  `/opt/google/chrome/chrome` and `/usr/bin/chromium` (symlink); `HOME`/`XDG_CACHE_HOME` under
  `/tmp/deepseek-chrome/`; every test run from the repo root with `timeout 90`.

## Scope

426 `commons/test/*.mjs` on this base. 95 start with `market|merch|label|listing|checkout`; **74 are already
named in `.github/workflows/*.yml`**; **21 are in no workflow**, and none of the 21 is in `commons/test/unit.mjs`
(grep, measured). All 21 are below.

## The 21, each run alone from the repo root, Chrome available (measured)

| file | runner | pass | fail | skip | browser? | s | first error |
|---|---|---|---|---|---|---|---|
| checkout-linked-resend.mjs | node --test | 2 | 0 | 0 | no | 0.2 | — |
| label-overflow-320.mjs | node --test | 1 | 0 | 0 | no | 3.7 | — |
| label-requests.mjs | node --test | 2 | 0 | 0 | no | 0.8 | — |
| market-menu-pages.mjs | node --test | 1 | 0 | 0 | no | 0.8 | — |
| merch-aletheia-frontend.mjs | node --test | 3 | 0 | 0 | no | 0.1 | — |
| merch-approve-floor.mjs | node --test | 1 | 0 | 0 | no | 0.2 | — |
| merch-approve-stale.mjs | node --test | 4 | 0 | 0 | no | 0.3 | — |
| merch-buy-stale.mjs | node --test | 1 | 0 | 0 | no | 0.2 | — |
| merch-buyspec-floor.mjs | node --test | 1 | 0 | 0 | no | 0.2 | — |
| merch-checkout.mjs | node --test | 1 | 0 | 0 | no | 0.2 | — |
| merch-every-size-floor.test.mjs | node --test | 3 | 0 | 0 | no | 0.3 | — |
| merch-listings-no-client-caller.mjs | node --test | 4 | 0 | 0 | no | 0.1 | — |
| merch-printer-route.mjs | node --test | 1 | 0 | 0 | no | 0.7 | — |
| merch-product-incomplete.mjs | node --test | 2 | 0 | 0 | no | 0.2 | — |
| merch-products-http-cold.mjs | node --test | 1 | 0 | 0 | no | 1.8 | — |
| merch-resend-boot.mjs | node --test | 2 | 0 | 0 | no | 0.2 | — |
| merch-resend-unsent.mjs | node --test | 1 | 0 | 0 | no | 0.2 | — |
| merch-sets.mjs | node --test | 2 | 0 | 0 | no | 1.6 | — |
| merch-view-floor.test.mjs | node --test | 1 | 0 | 0 | no | 0.2 | — |
| merch-299-signed-in.mjs | node (script) | n/a | n/a | n/a | **yes** | 8.5 | — |
| merch-aletheia-visual.mjs | node (script) | n/a | n/a | n/a | **yes** | 3.1 | — |

**0 red, 0 killed by the wrapper, 0 skipped.** "Browser? yes" = the file imports `puppeteer-core` and launches
a browser; "no" = no browser module referenced (grep of each file).

## The paste line for Setu (the 19 `node:test` files) — 34 assertions

Run as one command on this base (measured: **rc 0, 34 pass / 0 fail / 0 skipped, 4.8 s**):

```
node --test commons/test/checkout-linked-resend.mjs commons/test/label-overflow-320.mjs commons/test/label-requests.mjs commons/test/market-menu-pages.mjs commons/test/merch-aletheia-frontend.mjs commons/test/merch-approve-floor.mjs commons/test/merch-approve-stale.mjs commons/test/merch-buy-stale.mjs commons/test/merch-buyspec-floor.mjs commons/test/merch-checkout.mjs commons/test/merch-every-size-floor.test.mjs commons/test/merch-listings-no-client-caller.mjs commons/test/merch-printer-route.mjs commons/test/merch-product-incomplete.mjs commons/test/merch-products-http-cold.mjs commons/test/merch-resend-boot.mjs commons/test/merch-resend-unsent.mjs commons/test/merch-sets.mjs commons/test/merch-view-floor.test.mjs
```

Total added wall time ≈ 5 s. No Chrome needed for any of the 19.

## The two browser scripts: not in the paste line, and why

1. **`merch-aletheia-visual.mjs` has real assertions** (throws on page JS errors and on body horizontal
   overflow at 1536 and 390), so it can go red — but it **writes PNGs into the repo**
   (`teams/build/outputs/aletheia-customizer/product-customizer-<w>-fixture.png`). Measured: after my run
   `git status --porcelain` showed `M` + `??` in that folder; I restored with `git checkout -- teams/build/outputs`
   and deleted the untracked PNG, then the status was empty. Wiring it as-is would dirty the runner.
   It is also Kimi's Round 119 job (port to `puppeteer-core`-only, screenshots to a temp dir, env override) — the
   port fixes this. On this runner it ran on a browser and printed diagnostics with **no thrown error**.
2. **`merch-299-signed-in.mjs` is a diagnostic, not a test:** its header says "Not part of CI", its default head is
   PR #299's `3e60cce9…`, and it asserts nothing about the numbers it measures — it writes a result JSON
   (`"failure": null`) and a screenshot, and sets `process.exitCode = 1` only if the *journey* throws
   (server boot, sign-in, listing create, selector, navigation). Green here means "the page loaded and the
   geometry was captured", not "the geometry is right". Keep it out of CI as a gate.

## Silent pass: measured, and the answer is "not through `CHROMIUM=`"

- Neither script reads `CHROMIUM`. Both look for `CHROME_PATH`, `CHROMIUM_PATH`, `/opt/google/chrome/chrome`,
  `/opt/commons-browser/chrome-linux64/chrome`, `/usr/bin/chromium` (line 11–12 of each), then try
  `import('playwright') → chromium.executablePath()` (playwright is **not installed** here: measured
  `ERR_MODULE_NOT_FOUND`; `puppeteer-core` **is** installed). So `CHROMIUM=` disables nothing in these two, and
  their rc 0 with it set is **not** a silent pass — it is the same run with a browser.
- What *is* a skip-that-looks-green: the no-browser branch of both files is
  `console.log('SKIP: no Chrome/Chromium executable found; set CHROME_PATH.'); process.exit(0);` (lines 24–26 of
  `merch-299-signed-in.mjs`; the same block sits right after `findChrome()` in the visual fixture).
  Probed: a copy of each file inside `commons/test/` with its candidate list emptied printed exactly that line
  and **exited rc 0** for both. The copies were deleted; `git status --porcelain` is empty.
  So on a runner without Chrome at those paths these two read green to any rc-only CI step — the reason the
  Round 118 ports print a skip with a reason and the CI step fails on any skip.
- A note on my first attempt at that probe: copies in `/tmp` crashed `ERR_MODULE_NOT_FOUND` because their relative
  imports (`./lib/port.mjs`, `../..`) broke outside `commons/test/`. That rc 1 was my probe's artifact, not the
  files' behaviour; the in-repo probe above is the valid one.

## What this does not say

Nothing about whether those 34 assertions are strong; nothing about Windows/other-node versions; nothing about
whether any of the 21 duplicates an already-wired file. The census is by *filename prefix*, as the job scoped it.
