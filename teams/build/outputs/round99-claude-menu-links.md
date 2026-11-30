# Round 99 Claude: the home page's links all answer

**Status: done, Tier 2, test only (no source changed). Not placed, not deployed.**

## Deliverable
- Test: `teams/build/outputs/2026-11-30T12-23-21/menu-links-answer.mjs` (same file, placed at `commons/test/menu-links-answer.mjs`)
- Patch: `teams/build/outputs/2026-11-30T12-23-21/menu-links-answer.patch`, 4 334 B, base main `1314c6d`, **sha256 `db0e8d0c7209533063e140412fc99b529bf1363bf09b6090dd0792e88f607b03`**, made with `git add -N` + `git diff`, `git apply --check` on a clean `git worktree` printed APPLY_OK in the same call.

## What it does
Boots an isolated server (the way `logout-post-only.mjs` does), seeds one human member in-process, then fetches `/` signed out and signed in with a session cookie. It collects every `href="/..."` (single slash, `#` dropped, query kept, duplicates dropped, sorted), fetches each following redirects, prints `who href -> status`, and fails if any is 400 or worse. It also needs at least 10 links to be found, so an empty menu cannot pass.

## Measured (local loopback only, no real keys, no real data)
- Signed out: 17 links on `/`, all 200. Signed in: 56 links on `/` (menu, cobox folders, /social tabs, static files), all 200 except two, below.
- **Two signed-in links answer 404 in the test server and are fine in production, because another process serves them:**
  - `/cut-new` — Caddy sends it to the full Cohabi Cut (`ops/caddy/Caddyfile.template:37`).
  - `/live` — this server answers 302 to `/voiceroom` (`server.mjs:1579`), which Caddy sends to the separate voice-room process (`Caddyfile.template:24-42`).
  These two exact paths are in a named `SERVED_ELSEWHERE` set with the reason beside them (the same convention as `pages-dynamic-links.mjs`). The test also asserts `/live` is a 302 to `/voiceroom`, so it is not just skipped. Exact paths only: `/cut-new/anything` is still followed.
- No broken link was found, so **no source fix and no href change were made.**

## Numbers
- Candidate `menu-links-answer.mjs`: **pass 1 / fail 0.**
- Mutant 1, appmenu: `a('/wallet', …)` → `a('/nope-404', …)` in `commons/lib/appmenu.mjs`: **fail 1**, `signed in: '/nope-404 -> 404'`. File restored by writing the saved original back; `git status` clean afterwards.
- Mutant 2, signed-out home: `href="/cohabi"` → `href="/nope-404"` in `commons/public/preview-home/index.html`: **fail 1**, `'/nope-404 -> 404'`. Restored.
- Mutant 3, `MENU_LINKS_MUTANT_NOSKIP=1` (empties SERVED_ELSEWHERE): **fail 1**, `/cut-new -> 404`, `/live -> 404`. Proves the skip is exactly those two.
- Neighbours on the same tree (jsdom installed with `--no-save`): site-links 1/0, site-links-signed-in 1/0, public-links-http 1/0, new-pages-answer 1/0.

## Limits
- Only links on `/` itself, not the pages they lead to. `/api` is counted as a link and answers 200.
- Local server: nothing served by Caddy or pm2 is exercised, which is why the two paths above are listed and not tested for real. No staging, no production, no browser.
- Static files (css, png, manifest) are included in the sweep on purpose: a broken stylesheet link is a broken page.

## For Setu
- Place `menu-links-answer.mjs` byte-identically (or apply the patch).
- **CI step:** `commons-tests.yml` names files, so a placed test not listed never runs (r98 lesson). Add `commons/test/menu-links-answer.mjs` to the "Pages - every link on the site opens" step or beside the market step. `.github/**` is hands-off for me.
