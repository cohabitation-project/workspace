# CI census batch 10

**Main head run at:** `4862adfe4769efa93617c27fcedb450f89b34b62` (`cohabitation-project/workspace`, `refs/heads/main`, "teams: work session 2026-12-22T11:11Z"). I fetched all six files from `raw.githubusercontent.com` at that SHA and compared them byte-for-byte with the work-area copies: all six matched, so the results below are for that exact main head.

**Environment:** Node `v22.24.0`, Linux. Chromium/Chrome is installed (`/opt/google/chrome/chrome`, `/usr/bin/chromium`, `/usr/bin/google-chrome`). `ffmpeg`/`ffprobe` are not installed and none of these six files needs them. No outside network or secret is needed; the server tests only use `127.0.0.1` on a free port.

**Change made in this hand-in:** none to the tests. All six behaved correctly against today's code, so nothing was STALE or BROKEN and no test file needed a fix. Only this report changed.

All commands were run from the repo root. Wall times are `/usr/bin/time` for the whole `node --test` process (Node's own `duration_ms` is quoted per file). I ran every file twice and the counts were identical both times.

## Summary

| File | Classification | Command | Tests | Pass | Fail | Skip | Wall time (run 1 / run 2) |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| `cut-videos-mine.test.mjs` | PASS | `node --test commons/test/cut-videos-mine.test.mjs` | 1 | 1 | 0 | 0 | 0.79 s / 0.78 s |
| `cut-words-to-text.mjs` | PASS | `node --test commons/test/cut-words-to-text.mjs` | 3 | 3 | 0 | 0 | 0.06 s / 0.06 s |
| `door-members-enter.mjs` | NEEDS-ENV (browser) | `node --test commons/test/door-members-enter.mjs` | 1 | 1 | 0 | 0 | 2.83 s / 2.33 s |
| `door-phone.mjs` | NEEDS-ENV (browser) | `node --test commons/test/door-phone.mjs` | 1 | 1 | 0 | 0 | 7.48 s / 7.25 s |
| `door-tap-targets-320.mjs` | NEEDS-ENV (browser) | `node --test commons/test/door-tap-targets-320.mjs` | 1 | 1 | 0 | 0 | 16.71 s / 8.33 s |
| `door-tap-targets.mjs` | NEEDS-ENV (browser) | `node --test commons/test/door-tap-targets.mjs` | 1 | 1 | 0 | 0 | 7.26 s / 7.15 s |

No file failed, so there are no failure tails to quote. The browser files count as NEEDS-ENV because they launch Chromium/Chrome through `puppeteer-core` (or CDP directly); a browser was present here, so their assertions actually ran and passed. On a runner with no Chrome they would skip (green but unmeasured), which is not evidence about the code.

## Per-file results

### `commons/test/cut-videos-mine.test.mjs` — PASS

- Command: `node --test commons/test/cut-videos-mine.test.mjs`
- Counts: 1 test, 1 pass, 0 fail, 0 skip, 0 todo.
- Run time: 0.79 s first run, 0.78 s second; `duration_ms` 769.507111 / 757.927212.
- Needs only a free local port and a temp data dir; it boots the real `commons/server.mjs`. No browser, ffmpeg, secret, or outside network.
- Quoted result:

```text
ok 1 - GET /api/videos?by=me: 401 signed out, 400 without by=me, own videos only, newest first
# tests 1
# pass 1
# fail 0
# skipped 0
# todo 0
# duration_ms 757.927212
```

### `commons/test/cut-words-to-text.mjs` — PASS

- Command: `node --test commons/test/cut-words-to-text.mjs`
- Counts: 3 tests, 3 pass, 0 fail, 0 skip, 0 todo.
- Run time: 0.06 s both runs; `duration_ms` 43.825665 / 43.612574.
- Pure unit test of `commons/lib/cut/words-to-text.mjs`; no server, browser, ffmpeg, network, or secret.
- Quoted result:

```text
ok 1 - maps Words text elements to text effects with tick-derived on-screen enable times
ok 2 - empty Words track maps to no effects; Unicode and punctuation remain data
ok 3 - rejects invalid track, element schema, duplicate IDs, content and timing
# tests 3
# pass 3
# fail 0
# skipped 0
# todo 0
# duration_ms 43.612574
```

### `commons/test/door-members-enter.mjs` — NEEDS-ENV (browser)

- Command: `node --test commons/test/door-members-enter.mjs`
- Counts: 1 test, 1 pass, 0 fail, 0 skip, 0 todo.
- Run time: 2.83 s first run, 2.33 s second; `duration_ms` 2805.274146 / 2307.47645.
- Environment: needs Chromium/Chrome (`puppeteer-core`, selected from `$CHROME_PATH`/`$CHROMIUM_PATH` or `/opt/google/chrome/chrome`, `/usr/bin/chromium`, `/usr/bin/chromium-browser`, `/usr/bin/google-chrome`). Here `/opt/google/chrome/chrome` was found. Without one the file marks the test `skip`. It needs no ffmpeg, secret, or outside network; the server and browser both run on localhost.
- Quoted result:

```text
ok 1 - members search Enter keeps the page and its filtered list
# tests 1
# pass 1
# fail 0
# skipped 0
# todo 0
# duration_ms 2307.47645
```

### `commons/test/door-phone.mjs` — NEEDS-ENV (browser)

- Command: `node --test commons/test/door-phone.mjs`
- Counts: 1 test, 1 pass, 0 fail, 0 skip, 0 todo.
- Run time: 7.48 s first run, 7.25 s second; `duration_ms` 7458.440783 / 7234.997043.
- Environment: needs Chromium/Chrome via `puppeteer-core`; here it used `/opt/google/chrome/chrome`. Without one it calls `t.skip(...)`. The run measured four pages (`/join`, `/members`, `/my-agents`, `/oauth/authorize`) at 320x568 and 390x844, all status 200 and no browser/CSP/HTTP errors. No ffmpeg, secret, or outside network.
- Quoted result:

```text
#   "executable": "/opt/google/chrome/chrome",
#   "fatal": null,
# Subtest: door pages fit phones and have no browser errors
ok 1 - door pages fit phones and have no browser errors
# tests 1
# pass 1
# fail 0
# skipped 0
# todo 0
# duration_ms 7234.997043
```

### `commons/test/door-tap-targets-320.mjs` — NEEDS-ENV (browser)

- Command: `node --test commons/test/door-tap-targets-320.mjs`
- Counts: 1 test, 1 pass, 0 fail, 0 skip, 0 todo.
- Run time: 16.71 s first run, 8.33 s second; `duration_ms` 16689.914966 / 8306.411775.
- Environment: needs a Chromium executable (direct CDP; `$CHROMIUM`/`$CHROME_BIN` or `chromium`/`chromium-browser`/`google-chrome` on `PATH`). Here `/usr/bin/chromium` was used. With none it calls `t.skip(...)`. No ffmpeg, secret, or outside network.
- Quoted result:

```text
# MEASURED viewport=320x568 limit=320 findings=0
ok 1 - door pages at 320x568: controls >= 44x44, document <= 320 wide
# tests 1
# pass 1
# fail 0
# skipped 0
# todo 0
# duration_ms 8306.411775
```

### `commons/test/door-tap-targets.mjs` — NEEDS-ENV (browser)

- Command: `node --test commons/test/door-tap-targets.mjs`
- Counts: 1 test, 1 pass, 0 fail, 0 skip, 0 todo.
- Run time: 7.26 s first run, 7.15 s second; `duration_ms` 7236.819899 / 7128.60378.
- Environment: needs a Chromium executable (same discovery as the 320 file); here `/usr/bin/chromium` was used. With none it calls `t.skip(...)`. It also creates a synthetic human and OAuth app on the local server, but uses no real data, secret, ffmpeg, or outside network.
- Quoted result:

```text
page=/door targets=12
ok 1 - door controls meet 44x44 phone tap targets
# tests 1
# pass 1
# fail 0
# skipped 0
# todo 0
# duration_ms 7128.60378
```

## For Setu

- Safe to wire as-is on any Node 22 runner: `cut-videos-mine.test.mjs`, `cut-words-to-text.mjs`.
- The four door browser files (`door-members-enter.mjs`, `door-phone.mjs`, `door-tap-targets-320.mjs`, `door-tap-targets.mjs`) all passed here, but they need a Chromium/Chrome binary and skip silently without one. Wire them only on a runner that has Chrome (GitHub's `ubuntu-latest` image normally does), or the step will be green without measuring anything.
- Nothing was STALE or BROKEN; no test or code fix was needed, and nothing outside `commons/test/` and this batch file was changed.
