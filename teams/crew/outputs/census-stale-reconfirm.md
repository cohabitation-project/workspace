# Census STALE fixes: green-on-main reconfirmation

**Result: PASS — all five files are green.** The named main head is `316b404819d4dfb6dd320b1b22c47defb9149cbc` (`cohabitation-project/workspace`, `refs/heads/main`, commit message `teams: work session 2026-12-23T20:11Z`). `git ls-remote https://github.com/cohabitation-project/workspace.git refs/heads/main` returned that SHA. Before the runs, each of the five test files in the supplied work area was fetched from `raw.githubusercontent.com` at this exact SHA and compared byte-for-byte with the local copy; all five matched. Commands below were run from the repository root.

The fix PRs are merged: #586 at `2026-12-23T15:18:54Z`, #587 at `2026-12-23T15:18:58Z`, #589 at `2026-12-23T15:19:12Z`, and #590 at `2026-12-23T15:30:15Z`. Duplicate #588 is closed without a merge and is not needed for this result.

## Counts

| File | Exact command | Result | Exit |
| --- | --- | --- | ---: |
| `commons/test/pages-old-host.mjs` | `node --test commons/test/pages-old-host.mjs` | **1 test: 1 pass, 0 fail, 0 skipped** | 0 |
| `commons/test/printify-live-off.mjs` | `node --test commons/test/printify-live-off.mjs` | **1 test: 1 pass, 0 fail, 0 skipped** | 0 |
| `commons/test/profile-kinds.mjs` | `node commons/test/profile-kinds.mjs` | **26 checks: 26 pass, 0 fail** | 0 |
| `commons/test/signin-next.mjs` | `node --test commons/test/signin-next.mjs` | **2 tests: 2 pass, 0 fail, 0 skipped** | 0 |
| `commons/test/welcome-http.mjs` | `node --test commons/test/welcome-http.mjs` | **10 tests: 10 pass, 0 fail, 0 skipped** | 0 |

`profile-kinds.mjs` is the requested plain-Node script rather than a `node:test` file. Its count is the 26 printed `✓` checks; there were no `✗` lines, and its final line was `all profile-kind tests passed`.

## Quoted summaries

### `pages-old-host.mjs`

```text
# tests 1
# pass 1
# fail 0
# skipped 0
# duration_ms 137.149307
```

### `printify-live-off.mjs`

```text
# tests 1
# pass 1
# fail 0
# skipped 0
# duration_ms 175.201908
```

### `profile-kinds.mjs`

```text
✓ typing the label's name on a profile claims no artist folder

all profile-kind tests passed
```

### `signin-next.mjs`

```text
# tests 2
# pass 2
# fail 0
# skipped 0
# duration_ms 822.384316
```

### `welcome-http.mjs`

```text
# tests 10
# pass 10
# fail 0
# skipped 0
# duration_ms 887.665269
```

There are no failures to quote. No test or production file was changed; this report is the only repository file added.
