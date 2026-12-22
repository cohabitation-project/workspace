# CI census batch 07

Head run: `main`, using the supplied work area for Desk item `t_ba5117c798`. The commit SHA cannot be recovered from this copy: it has no `.git` metadata, and `git rev-parse HEAD` returns `fatal: not a git repository (or any of the parent directories): .git`. No SHA is guessed here. A reviewer rerunning the same supplied tree should see the same counts; I ran every file at least twice and the counts agreed.

Environment: Node.js `v22.24.0`, Linux. Neither `ffmpeg` nor `ffprobe` is on `PATH` (`command -v` finds neither; Node's `spawnSync('ffmpeg', …)` reports `EACCES`), so only tests that gate on a real ffmpeg skipped. No network, browser, or secret was needed by any file.

Commands were run from the repository root. Run time is the test runner's reported `duration_ms`, with the measured shell wall time in parentheses.

## Census

| File | Exact command | Classification | Pass | Fail | Skip | Run time |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| `commons/test/cut-render-error-text.test.mjs` | `node --test commons/test/cut-render-error-text.test.mjs` | **PASS** — ready to wire into CI | 12 | 0 | 0 | 192.579783 ms (0.22 s wall) |
| `commons/test/cut-render-job.test.mjs` | `node --test commons/test/cut-render-job.test.mjs` | **PASS** — ready to wire into CI (one optional real-ffmpeg subtest skips) | 10 | 0 | 1 | 87.331875 ms (0.12 s wall) |
| `commons/test/cut-render-music-fade.mjs` | `node --test commons/test/cut-render-music-fade.mjs` | **NEEDS-ENV** — needs `ffmpeg` | 0 | 0 | 1 | 66.195056 ms (0.10 s wall) |
| `commons/test/cut-render-plan.mjs` | `node --test commons/test/cut-render-plan.mjs` | **PASS** — ready to wire into CI | 33 | 0 | 0 | 112.053596 ms (0.14 s wall) |
| `commons/test/cut-render-real.mjs` | `node --test commons/test/cut-render-real.mjs` | **NEEDS-ENV** — needs `ffmpeg` (and a font for drawtext) | 0 | 0 | 1 | 90.498098 ms (0.12 s wall) |
| `commons/test/cut-render-timeout-orphan.mjs` | `node --test commons/test/cut-render-timeout-orphan.mjs` | **PASS** — ready to wire into CI (Linux-only: reads `/proc`) | 2 | 0 | 0 | 2012.755211 ms (2.05 s wall) |

## Quoted results

### `commons/test/cut-render-error-text.test.mjs` — PASS

Command: `node --test commons/test/cut-render-error-text.test.mjs`

```text
1..12
# tests 12
# suites 0
# pass 12
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 192.579783
```

All twelve clean-error-sentence tests passed without ffmpeg, a browser, network, or a secret. The two shell-script ffmpeg cases and the fork case use a fake `ffmpeg` script / the real fork path, so they ran here. Ready to wire into CI.

### `commons/test/cut-render-job.test.mjs` — PASS

Command: `node --test commons/test/cut-render-job.test.mjs`

```text
ok 11 - real ffmpeg: a 3 s clip trimmed 0.5..1.5 with a caption comes out about 1 s # SKIP no ffmpeg
1..11
# tests 11
# suites 0
# pass 10
# fail 0
# cancelled 0
# skipped 1
# todo 0
# duration_ms 87.331875
```

Ten planner/argv/refusal tests passed. The only skip is the optional final real-ffmpeg render (`# SKIP no ffmpeg`), which needs `ffmpeg` on `PATH` (or `FFMPEG`). The file is ready to wire into CI as-is; on a runner without ffmpeg it still exercises the ten non-ffmpeg tests and skips the real render.

### `commons/test/cut-render-music-fade.mjs` — NEEDS-ENV

Command: `node --test commons/test/cut-render-music-fade.mjs`

```text
# Cut music-fade render test ffmpeg: unavailable (render test will skip)
ok 1 - placed planner fades music in: first 0.1s RMS is at least 12 dB below 0.6s RMS # SKIP real-ffmpeg test requires FFMPEG or ffmpeg on PATH (spawnSync ffmpeg EACCES)
1..1
# tests 1
# suites 0
# pass 0
# fail 0
# cancelled 0
# skipped 1
# todo 0
# duration_ms 66.195056
```

The single test is a real-ffmpeg integration check and did not execute. It needs `ffmpeg` installed or `FFMPEG` set; it also generates media with `lavfi` and extracts RMS samples via ffmpeg. No browser, production network, or secret is involved. This is a skip, not evidence that music-fade rendering passes. Once ffmpeg is available, the test also runs a planner capability probe and skips if the planner does not yet emit the expected `afade` filter.

### `commons/test/cut-render-plan.mjs` — PASS

Command: `node --test commons/test/cut-render-plan.mjs`

```text
1..33
# tests 33
# suites 0
# pass 33
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 112.053596
```

All thirty-three planner tests passed without external tools. Ready to wire into CI.

### `commons/test/cut-render-real.mjs` — NEEDS-ENV

Command: `node --test commons/test/cut-render-real.mjs`

```text
# Cut Words render test ffmpeg: unavailable (render test will skip)
# Cut Words render test fc-match sans: DejaVuSans.ttf: "DejaVu Sans" "Book"
ok 1 - placed planner renders a timed Words caption: absent / visible / absent # SKIP real-ffmpeg test requires FFMPEG or ffmpeg on PATH (spawnSync ffmpeg EACCES)
1..1
# tests 1
# suites 0
# pass 0
# fail 0
# cancelled 0
# skipped 1
# todo 0
# duration_ms 90.498098
```

The single real-ffmpeg Words-render test did not execute. It needs `ffmpeg` installed or `FFMPEG` set, plus a usable drawtext font (`fc-match sans` resolves to `DejaVu Sans` on this runner). No browser, production network, or secret is involved. This is a skip, not evidence that the caption render passes.

### `commons/test/cut-render-timeout-orphan.mjs` — PASS

Command: `node --test commons/test/cut-render-timeout-orphan.mjs`

```text
1..2
# tests 2
# suites 0
# pass 2
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 2012.755211
```

Both timeout/orphan tests passed. The test uses a fake `ffmpeg` shell script and reads `/proc/<pid>/stat`, so it is Linux-only; it needs no real ffmpeg, browser, network, or secret. Ready to wire into CI on a Linux runner (the two tests take about 2 s because of the timeout/wait windows).

## STALE fixes

None. All six files behaved correctly against today's code, so no test file was changed and there are no STALE reasons to review. The only two files not exercising their assertions here are `cut-render-music-fade.mjs` and `cut-render-real.mjs`, which skip for a missing real `ffmpeg`; they are NEEDS-ENV, not STALE and not BROKEN. No code under `commons/lib`, `commons/public`, or any workflow was touched.
