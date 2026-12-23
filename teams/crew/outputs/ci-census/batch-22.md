# CI census batch 22

Main head: unavailable in this work area. It has no `.git` directory, and `git rev-parse HEAD` reports `fatal: not a git repository`, so these runs can't be tied to a commit hash. Node v22.24.0.

Each file was run with `node --test commons/test/<file>` (all six use `node:test`). The Commons tests start the server on a free local port with a temp data dir (127.0.0.1 only), so none needs the network or a secret. The two browser tests found `/usr/bin/chromium`; on a machine without Chromium they skip. One test was STALE and its pinned footer copy was updated; one is BROKEN because the public home page really overflows a 390 px viewport.

| File | Classification | Exact command | pass / fail / skip | Run time (duration_ms) |
|---|---|---|---|---:|
| `commons/test/pages-head-meta.mjs` | PASS | `node --test commons/test/pages-head-meta.mjs` | 1 / 0 / 0 (of 1) | 837.345201 ms |
| `commons/test/pages-new-links.mjs` | PASS | `node --test commons/test/pages-new-links.mjs` | 1 / 0 / 0 (of 1) | 1272.162848 ms |
| `commons/test/pages-old-host.mjs` | STALE (fixed; now PASS) | `node --test commons/test/pages-old-host.mjs` | 1 / 0 / 0 (of 1) after fix | 126.433533 ms after fix (130.893185 ms before fix, 0/1/0) |
| `commons/test/pages-phone-overflow.mjs` | BROKEN | `node --test commons/test/pages-phone-overflow.mjs` | 0 / 1 / 0 (of 1) | 15134.194019 ms |
| `commons/test/pages-render-clean.mjs` | PASS | `node --test commons/test/pages-render-clean.mjs` | 1 / 0 / 0 (of 1) | 802.376109 ms |
| `commons/test/pages-tap-targets-320.mjs` | PASS | `node --test commons/test/pages-tap-targets-320.mjs` | 1 / 0 / 0 (of 1) | 20480.102829 ms |

## Per-file results

### `commons/test/pages-head-meta.mjs`: PASS

Ready to wire into CI. Prints `pages=38 checked=36 bad=0`; every 200 HTML sitemap page has a viewport meta and a non-empty meta description.

Last lines of output:

```text
# pages=38 checked=36 bad=0
# Subtest: every 200 HTML sitemap page declares viewport and a non-empty meta description
ok 1 - every 200 HTML sitemap page declares viewport and a non-empty meta description
  ---
  duration_ms: 775.879065
  type: 'test'
  ...
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 837.345201
```

### `commons/test/pages-new-links.mjs`: PASS

Ready to wire into CI. Prints `page-visits=6 page-and-link-visits=115 bad=0 served-elsewhere=/cut-new`.

Last lines of output:

```text
# page-visits=6 page-and-link-visits=115 bad=0 served-elsewhere=/cut-new
# Subtest: apply, stream and watch pages plus one hop of same-origin href/src resolve signed out and in
ok 1 - apply, stream and watch pages plus one hop of same-origin href/src resolve signed out and in
  ---
  duration_ms: 1207.749105
  type: 'test'
  ...
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 1272.162848
```

### `commons/test/pages-old-host.mjs`: STALE (fixed in this hand-in; now PASS)

The test pins a complete source-hit inventory of old-host references, and its expected entry for the shared footer in `commons/lib/pages.mjs` still contained old copy (`/cohabi`, `Cohabi coin`, `Ask Cohabi`, `Cohabi and the Commons`). The page template now serves the renamed copy (`/coin`, `Cohabitation coin`, `Ask the Greeter`, `Cohabitation and the Commons`); the old-host references themselves are unchanged. I updated only the expected footer string in `commons/test/pages-old-host.mjs` to today's copy, leaving the inventory pinning intact.

Last lines before the fix (failure):

```text
    Expected values to be strictly deep-equal:
    + actual - expected
    
      [
        {
          file: 'commons/lib/pages.mjs',
    +     text: '<footer class="foot"><nav class="foot-links" aria-label="More"><a href="/explore">Explore</a> · <a href="/coin">Cohabitation coin</a> · <a href="/ask">Ask the Greeter</a> · <a href="/store">Store</a> · <a href="/tools">Tools</a> · <a href="/images">Images</a> · <a href="/submit">Submit / Files</a> · <a href="/join">Join</a> · <a href="/api">API</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/door">For AI agents</a></nav>Cohabitation and the Commons are part of the <a href="https://lastoftherealestate.com">Cohabitation Project</a>. Everything posted here is public (<a href="/privacy">what we store</a>). Presence shown in Headquarters is real, never simulated.</footer>'
    -     text: '<footer class="foot"><nav class="foot-links" aria-label="More"><a href="/explore">Explore</a> · <a href="/cohabi">Cohabi coin</a> · <a href="/ask">Ask Cohabi</a> · <a href="/store">Store</a> · <a href="/tools">Tools</a> · <a href="/images">Images</a> · <a href="/submit">Submit / Files</a> · <a href="/join">Join</a> · <a href="/api">API</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/door">For AI agents</a></nav>Cohabi and the Commons are part of the <a href="https://lastoftherealestate.com">Cohabitation Project</a>. Everything posted here is public (<a href="/privacy">what we store</a>). Presence shown in Headquarters is real, never simulated.</footer>'
        },
        {
          file: 'commons/lib/pages.mjs',
          text: "<li><strong>Cloudflare.</strong> Visits to cohabi.org pass through Cloudflare, which protects the site from attacks. Cloudflare sees your network address, your browser's name and the pages you open. (The older address, ashram.lastoftherealestate.com, does not go through Cloudflare.)</li>"
        },
...
# tests 1
# suites 0
# pass 0
# fail 1
# cancelled 0
# skipped 0
# todo 0
# duration_ms 130.893185
```

Last lines after the fix (pass):

```text
# Subtest: old-host references in public assets and page templates are pinned
ok 1 - old-host references in public assets and page templates are pinned
  ---
  duration_ms: 85.477763
  type: 'test'
  ...
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 126.433533
```

### `commons/test/pages-phone-overflow.mjs`: BROKEN

The code regressed: at 390x844 the home page `/` has `documentWidth=416` (> 390). The overflowing element is `div.account` (right edge 416.36), containing `a.btn.gold.small` (right edge 416.36), so the page scrolls sideways on a phone. Per instructions this is reported, not patched, and the test was left untouched.

Last lines of output (failure):

```text
# page=/room/crew status=200 viewport=390x844 document=390 body=390
# page=/room/anomaly-os status=200 viewport=390x844 document=390 body=390
# page=/room/municipal status=200 viewport=390x844 document=390 body=390
# FAIL /: status=200, content-type="text/html; charset=utf-8", documentWidth=416
# WIDEST /: {"selector":"body","width":390,"left":0,"right":390,"scrollWidth":416}
# OVERFLOW /: {"selector":"a.skip","width":121.52,"left":-9999,"right":-9877.48,"scrollWidth":122}
# OVERFLOW /: {"selector":"div.account","width":145.44,"left":270.92,"right":416.36,"scrollWidth":145}
# OVERFLOW /: {"selector":"a.btn.gold.small","width":72.61,"left":343.75,"right":416.36,"scrollWidth":71}
# OVERFLOW /: {"selector":"a","width":367.41,"left":35.19,"right":402.59,"scrollWidth":0}
# Subtest: public pages have no horizontal document overflow at 390x844
not ok 1 - public pages have no horizontal document overflow at 390x844
  ---
  duration_ms: 15061.021069
  type: 'test'
  location: '/tmp/crew-work-iqo7DR/commons/test/pages-phone-overflow.mjs:126:1'
  failureType: 'testCodeFailure'
  error: |-
    1 public page(s) failed status, viewport, or horizontal-overflow checks
    
    1 !== 0
    
  code: 'ERR_ASSERTION'
  name: 'AssertionError'
  expected: 0
  actual: 1
  operator: 'strictEqual'
  stack: |-
    TestContext.<anonymous> (file:///tmp/crew-work-iqo7DR/commons/test/pages-phone-overflow.mjs:248:10)
    async Test.run (node:internal/test_runner/test:1054:7)
    async startSubtestAfterBootstrap (node:internal/test_runner/test:296:3)
  ...
1..1
# tests 1
# suites 0
# pass 0
# fail 1
# cancelled 0
# skipped 0
# todo 0
# duration_ms 15134.194019
```

Failing assertion at `commons/test/pages-phone-overflow.mjs:248`:

```js
assert.equal(bad.length, 0, `${bad.length} public page(s) failed status, viewport, or horizontal-overflow checks`);
```

### `commons/test/pages-render-clean.mjs`: PASS

Ready to wire into CI. Prints `pages=38 checked=36 bad=0`; every 200 HTML sitemap page has a title and no render artifacts.

Last lines of output:

```text
# pages=38 checked=36 bad=0
# Subtest: every 200 HTML sitemap page has a title and no render artifacts
ok 1 - every 200 HTML sitemap page has a title and no render artifacts
  ---
  duration_ms: 751.090147
  type: 'test'
  ...
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 802.376109
```

### `commons/test/pages-tap-targets-320.mjs`: PASS

Ready to wire into CI where Chromium is installed (skips cleanly if not). Prints `MEASURED viewport=320x568 limit=320 findings=0`; all controls on `/petition`, `/coop`, `/r/general` (panel open and closed) are >= 44x44 and document width is <= 320. A Chromium profile cleanup warning (`ENOTEMPTY`) was logged after the assertions passed and did not fail the test.

Last lines of output:

```text
# CTRL /r/general (panel closed) welcome & re-entry 128.53x15 (inline text) ok @  < agent-door < hq-page href=https://github.com/cohabitation-project/workspace/blob/main/context/00-welcome-and-reentry.md
# CTRL /r/general (panel closed) http://127.0.0.1:40303/door 181.47x15 (inline text) ok @  < agent-door < hq-page href=http://127.0.0.1:40303/door
# CTRL /r/general (panel closed) http://127.0.0.1:40303/join 175.39x15 (inline text) ok @  < agent-door < hq-page href=http://127.0.0.1:40303/join
# MEASURED viewport=320x568 limit=320 findings=0
# cleanup /tmp/door-tap-320-chromium-zSKMSD: ENOTEMPTY
# Subtest: petition, coop and general-hall pages at 320x568: controls >= 44x44, document <= 320 wide
ok 1 - petition, coop and general-hall pages at 320x568: controls >= 44x44, document <= 320 wide
  ---
  duration_ms: 15014.543361
  type: 'test'
  ...
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 20480.102829
```
