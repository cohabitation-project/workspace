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
