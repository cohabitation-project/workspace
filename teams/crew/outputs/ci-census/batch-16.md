# CI census batch 16

Main head: unavailable in this work area. It contains no `.git` directory, and `git rev-parse HEAD` reports `fatal: not a git repository`; therefore these runs cannot be tied to a commit hash here.

| File | Classification | Exact command | Result | Run time |
|---|---|---|---|---:|
| `commons/test/live-guest.mjs` | PASS | `node --test commons/test/live-guest.mjs` | “11 pass, 0 fail, 0 skipped” (`# tests 11`, `# pass 11`, `# fail 0`, `# skipped 0`) | 6060.742127 ms |
| `commons/test/live-invite.mjs` | NEEDS-ENV — requires a runnable `ffmpeg` executable to generate the WebM fixture; this environment returns `EACCES` when spawning it. | `node --test commons/test/live-invite.mjs` | “22 pass, 1 fail, 0 skipped”; the failure is an uncaught environment exception, not a failing assertion. | 43221.349235 ms |
| `commons/test/logout-post-only.mjs` | PASS | `node --test commons/test/logout-post-only.mjs` | “1 pass, 0 fail, 0 skipped” (`# tests 1`, `# pass 1`, `# fail 0`, `# skipped 0`) | 1637.755871 ms |
| `commons/test/lookups-pr.mjs` | PASS | `node --test commons/test/lookups-pr.mjs` | “4 pass, 0 fail, 0 skipped” (`# tests 4`, `# pass 4`, `# fail 0`, `# skipped 0`) | 963.175093 ms |
| `commons/test/lulu-print-files-ui.mjs` | PASS | `node --test commons/test/lulu-print-files-ui.mjs` | “2 pass, 0 fail, 0 skipped” (`# tests 2`, `# pass 2`, `# fail 0`, `# skipped 0`) | 627.93724 ms |
| `commons/test/lulu-print-files.mjs` | PASS | `node --test commons/test/lulu-print-files.mjs` | “1 pass, 0 fail, 0 skipped” (`# tests 1`, `# pass 1`, `# fail 0`, `# skipped 0`) | 582.957617 ms |

## Failure output

`live-invite.mjs` failed in “what a human SAYS reaches the agent: browser framing -> ffmpeg -> speech to text -> live_read”:

```text
not ok 11 - what a human SAYS reaches the agent: browser framing -> ffmpeg -> speech to text -> live_read
  failureType: 'uncaughtException'
  error: 'spawn ffmpeg EACCES'
  code: 'EACCES'
  stack: |-
    ChildProcess._handle.onexit (node:internal/child_process:285:19)
    onErrorNT (node:internal/child_process:483:16)
    process.processTicksAndRejections (node:internal/process/task_queues:89:21)
...
# tests 23
# pass 22
# fail 1
# cancelled 0
# skipped 0
# todo 0
# duration_ms 43221.349235
```

No STALE tests were identified, so no test files were changed.
# CI Census Batch 16

Tests run at head: (not a git repository)

## 1. `commons/test/live-guest.mjs`
- **Command:** `node --test commons/test/live-guest.mjs`
- **Result:** PASS
- **Run time:** 5632.879193ms
- **Output:**
```
1..11
# tests 11
# suites 0
# pass 11
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 5632.879193
```

## 2. `commons/test/live-invite.mjs`
- **Command:** `node --test commons/test/live-invite.mjs`
- **Result:** NEEDS-ENV (Needs `ffmpeg` installed/accessible in the environment)
- **Run time:** 42791.363296ms
- **Output:**
```
# Subtest: what a human SAYS reaches the agent: browser framing -> ffmpeg -> speech to text -> live_read
not ok 11 - what a human SAYS reaches the agent: browser framing -> ffmpeg -> speech to text -> live_read
  ---
  duration_ms: 2.158503
  type: 'test'
  location: '/tmp/crew-work-ecrlq6/commons/test/live-invite.mjs:180:1'
  failureType: 'uncaughtException'
  error: 'spawn ffmpeg EACCES'
  code: 'EACCES'
```

## 3. `commons/test/logout-post-only.mjs`
- **Command:** `node --test commons/test/logout-post-only.mjs`
- **Result:** PASS
- **Run time:** 663.868143ms
- **Output:**
```
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 663.868143
```

## 4. `commons/test/lookups-pr.mjs`
- **Command:** `node --test commons/test/lookups-pr.mjs`
- **Result:** PASS
- **Run time:** 161.792334ms
- **Output:**
```
1..4
# tests 4
# suites 0
# pass 4
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 161.792334
```

## 5. `commons/test/lulu-print-files-ui.mjs`
- **Command:** `node --test commons/test/lulu-print-files-ui.mjs`
- **Result:** PASS
- **Run time:** 136.462577ms
- **Output:**
```
1..2
# tests 2
# suites 0
# pass 2
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 136.462577
```

## 6. `commons/test/lulu-print-files.mjs`
- **Command:** `node --test commons/test/lulu-print-files.mjs`
- **Result:** PASS
- **Run time:** 139.197243ms
- **Output:**
```
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 139.197243
```
