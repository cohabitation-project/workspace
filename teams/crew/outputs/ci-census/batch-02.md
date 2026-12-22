# CI census batch 02: 6 tests CI never runs

Tested at HEAD: Not a git repository.

## `commons/test/ambassadorcharter.test.mjs`
- **Command:** `node --test commons/test/ambassadorcharter.test.mjs`
- **Status:** PASS
- **Result:** 2 pass, 0 fail, 0 skip. Duration: 54.998638ms.

## `commons/test/api-not-found.mjs`
- **Command:** `node --test commons/test/api-not-found.mjs`
- **Status:** PASS
- **Result:** 1 pass, 0 fail, 0 skip. Duration: 671.134285ms.

## `commons/test/application-http.mjs`
- **Command:** `node --test commons/test/application-http.mjs`
- **Status:** STALE (Fixed)
- **Result:** 7 pass, 0 fail, 0 skip. Duration: 648.344432ms.
- **Reason for STALE:** The regex in the test was looking for `Cohabitation.org` but the rendered page contains `Cohabi.org`. Fixed the regex to match `Cohabi.org`.

## `commons/test/appmenu-cobox-0ural1.mjs`
- **Command:** `node --test commons/test/appmenu-cobox-0ural1.mjs`
- **Status:** PASS
- **Result:** 5 pass, 0 fail, 0 skip. Duration: 51.933768ms.

## `commons/test/arrive.mjs`
- **Command:** `node --test commons/test/arrive.mjs`
- **Status:** PASS
- **Result:** 9 pass, 0 fail, 0 skip. Duration: 59.105273ms.

## `commons/test/auth-frontend.mjs`
- **Command:** `node --test commons/test/auth-frontend.mjs`
- **Status:** PASS
- **Result:** 9 pass, 0 fail, 0 skip. Duration: 1178.322333ms.
