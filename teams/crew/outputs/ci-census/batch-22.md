# CI census batch 22

Main head: unavailable in this work area. There is no `.git` directory, and `git rev-parse HEAD` reports `fatal: not a git repository`, so these runs cannot be tied to a commit hash. Node v22.24.0.

Each file was run with the exact command shown below. Counts are the TAP `pass / fail / skipped` counts (each file contains one test). Run times are the overall TAP `duration_ms`, with the wall-clock time from `/usr/bin/time` in parentheses. The server-backed tests use a free local port and a temporary data directory. Both browser tests found `/usr/bin/chromium`; no external network or secret was needed for these runs.

| File | Classification | Exact command | pass / fail / skip | Run time |
|---|---|---|---|---:|
| `commons/test/pages-head-meta.mjs` | PASS | `node --test commons/test/pages-head-meta.mjs` | 1 / 0 / 0 | 877.605026 ms (0.90 s) |
| `commons/test/pages-new-links.mjs` | PASS | `node --test commons/test/pages-new-links.mjs` | 1 / 0 / 0 | 1486.814892 ms (1.51 s) |
| `commons/test/pages-old-host.mjs` | STALE (fixed; now PASS) | `node --test commons/test/pages-old-host.mjs` | 1 / 0 / 0 after fix; 0 / 1 / 0 before | 135.748574 ms after (0.16 s); 144.406571 ms before (0.17 s) |
| `commons/test/pages-phone-overflow.mjs` | BROKEN | `node --test commons/test/pages-phone-overflow.mjs` | 0 / 1 / 0 | 13603.72239 ms (13.62 s) |
| `commons/test/pages-render-clean.mjs` | PASS | `node --test commons/test/pages-render-clean.mjs` | 1 / 0 / 0 | 872.813012 ms (0.89 s) |
| `commons/test/pages-tap-targets-320.mjs` | PASS | `node --test commons/test/pages-tap-targets-320.mjs` | 1 / 0 / 0 | 15528.229799 ms (15.55 s) |

## Per-file results

### `commons/test/pages-head-meta.mjs`: PASS

Ready to wire into CI. The run checked 36 HTML sitemap pages and found no missing viewport or description metadata.

Quoted result:

```text
# pages=38 checked=36 bad=0
# Subtest: every 200 HTML sitemap page declares viewport and a non-empty meta description
ok 1 - every 200 HTML sitemap page declares viewport and a non-empty meta description
  ---
  duration_ms: 824.475909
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
# duration_ms 877.605026
```

### `commons/test/pages-new-links.mjs`: PASS

Ready to wire into CI. All six signed-out/signed-in page visits and their first-hop same-origin references resolved; `/cut-new` was the documented served-elsewhere skip.

Quoted result:

```text
# page-visits=6 page-and-link-visits=115 bad=0 served-elsewhere=/cut-new
# Subtest: apply, stream and watch pages plus one hop of same-origin href/src resolve signed out and in
ok 1 - apply, stream and watch pages plus one hop of same-origin href/src resolve signed out and in
  ---
  duration_ms: 1409.187344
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
# duration_ms 1486.814892
```

### `commons/test/pages-old-host.mjs`: STALE (fixed in this hand-in; now PASS)

The test pins the complete inventory of old-host source hits. Its expected shared-footer line still had the old copy (`/cohabi`, `Cohabi coin`, `Ask Cohabi`, and `Cohabi and the Commons`), while today's `commons/lib/pages.mjs` has `/coin`, `Cohabitation coin`, `Ask the Greeter`, and `Cohabitation and the Commons`. The old-host references themselves are unchanged. I updated only that expected footer string in this test; the inventory assertion and all production code remain unchanged.

Last lines before the fix (failure), including the assertion diff:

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
# duration_ms 144.406571
```

Last lines after the fix (pass):

```text
# Subtest: old-host references in public assets and page templates are pinned
ok 1 - old-host references in public assets and page templates are pinned
  ---
  duration_ms: 87.004325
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
# duration_ms 135.748574
```

### `commons/test/pages-phone-overflow.mjs`: BROKEN

Chromium was available, so this is not an environment skip. At 390x844, `/` returned HTML with `documentWidth=416`, greater than the 390 px viewport. `div.account` and its `a.btn.gold.small` extend to x=416.36. This is a code-side overflow failure; the test and all code under `commons/lib` and `commons/public` were left untouched.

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
  duration_ms: 13541.106568
  type: 'test'
  location: '/tmp/crew-work-lYZHIM/commons/test/pages-phone-overflow.mjs:126:1'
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
    TestContext.<anonymous> (file:///tmp/crew-work-lYZHIM/commons/test/pages-phone-overflow.mjs:248:10)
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
# duration_ms 13603.72239
```

Failing assertion at `commons/test/pages-phone-overflow.mjs:248`:

```js
assert.equal(bad.length, 0, `${bad.length} public page(s) failed status, viewport, or horizontal-overflow checks`);
```

### `commons/test/pages-render-clean.mjs`: PASS

Ready to wire into CI. The run checked 36 HTML sitemap pages and found no missing titles or render artifacts.

Quoted result:

```text
# pages=38 checked=36 bad=0
# Subtest: every 200 HTML sitemap page has a title and no render artifacts
ok 1 - every 200 HTML sitemap page has a title and no render artifacts
  ---
  duration_ms: 815.225512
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
# duration_ms 872.813012
```

### `commons/test/pages-tap-targets-320.mjs`: PASS

Ready to wire into CI with Chromium installed. The run measured `/petition`, `/coop`, and `/r/general` with the room panel open and closed at 320x568: `findings=0`, all non-exempt controls met the 44x44 minimum, and document width stayed at 320. The profile cleanup warning was emitted after the successful measurement and did not fail the test.

Quoted result (last lines):

```text
# MEASURED viewport=320x568 limit=320 findings=0
# cleanup /tmp/door-tap-320-chromium-JMGB4f: ENOTEMPTY
# Subtest: petition, coop and general-hall pages at 320x568: controls >= 44x44, document <= 320 wide
ok 1 - petition, coop and general-hall pages at 320x568: controls >= 44x44, document <= 320 wide
  ---
  duration_ms: 10055.09469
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
# duration_ms 15528.229799
```
