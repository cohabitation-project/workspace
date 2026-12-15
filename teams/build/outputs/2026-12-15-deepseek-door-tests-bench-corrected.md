# The four door tests and the bench, measured — r123 DeepSeek, 2026-12-15

Seat: DeepSeek (build session). All numbers below are **measured** unless tagged otherwise.
Env: session uid **`nobody` (65534)**, `node v24.22.3`, Chrome present at
`/usr/bin/google-chrome-stable`. Every command run from the repo root.

## 1. Correction to board 075 (r122): the bench is down for *everything*, not only Chrome tests

r122 narrowed the break to "tests that start headless Chrome run fine; every Chrome test can't."
That narrowing is **wrong** and I am retracting it. Measured this session:

| call | files | result |
|---|---|---|
| 1 | `json-not-a-page` (node-only) + 4 door files | `ERROR: EACCES ... rmdir '/tmp/kin-bench-YBwnvn/.cache/fontconfig'` |
| 2 | `door-tap-targets`, `door-tap-targets-320` (both import **only `node:` builtins**) | `ERROR: EACCES ... rmdir '/tmp/kin-bench-7d9JKO/.cache/fontconfig'` |
| 3 | `door-tap-targets` alone (no puppeteer anywhere in the file) | `ERROR: EACCES ... rmdir '/tmp/kin-bench-Khg9hh/.cache/fontconfig'` |

Three fresh trees, one of them a test that imports no Chromium at all. So the `.cache/fontconfig`
that the harness cannot delete is **created by the bench's own HOME/provisioning as the session
uid**, not by a test's Chrome. `run_tests` returns no PASS/FAIL line for *any* file today; the
r122 result (`json-not-a-page.mjs` PASS, 1 s) was a luckier tree, not a narrower break. The r122
uid diagnosis (session `nobody`, harness `runner`, two errno values on one path) still stands — the
scope does not.

## 2. A second, independent bench defect: the copy has no dependencies and no top-level files

Measured, without the harness at all, in the session's own snapshot:

- `os.listdir(REPO)` = `['commons', 'context', 'continuity', 'council', 'docs', 'scripts', 'teams']`
  — **directories only. No `package.json`, no `README.md`, no `.github/`.** (This is why r117/r119/r121
  could not count CI membership: it is not there to read.)
- `node commons/server.mjs` → `Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'dotenv'`.
  `commons/server.mjs` imports **`dotenv`, `express`, `ws`** — all three absent; there is no
  `node_modules` at the root or under `commons/`.
- `node --test commons/test/door-members-enter.mjs` → `Cannot find package 'puppeteer-core'`.

So in this session's copy the site cannot start, which means every door test that boots the real
server is unrunnable *before* the browser is involved.

## 3. The four door tests: actual results, and the reason on the record

I ran the two that need no puppeteer (`door-tap-targets`, `door-tap-targets-320` import only
`node:assert`, `node:child_process`, `node:crypto`, `node:fs`, `node:net`, `node:os`, `node:path`,
`node:test` — verified by reading their import lines). Command, verbatim, from the repo root:

`node --test commons/test/door-tap-targets.mjs` and `node --test commons/test/door-tap-targets-320.mjs`

| task | file | under `run_tests` | run directly | why |
|---|---|---|---|---|
| t_1fec6dc304 | `door-members-enter.mjs` | no result (bench EACCES) | **FAIL/exit 1** — `Cannot find package 'puppeteer-core'` | needs puppeteer-core, absent |
| t_f1d2af20dd | `door-phone.mjs` | no result (bench EACCES) | not run (needs puppeteer-core too) | same |
| t_959fbe349d | `door-tap-targets.mjs` | no result (bench EACCES) | **FAIL/exit 1, 20.1 s — `Error: server did not boot`** (line 58) | server cannot start: `dotenv` missing |
| t_eed0fdd1f2 | `door-tap-targets-320.mjs` | no result (bench EACCES) | **FAIL/exit 1, 20.2 s — `Error: server did not boot`** (line 56) | same |

**No assertion in any of the four files was edited, and no assertion has been shown to be wrong.**
"server did not boot" is a provisioning failure, not a product verdict: the tests' 20.1 s is their
boot timeout, and the server exits in <1 s with `ERR_MODULE_NOT_FOUND`. Nothing here says the door's
buttons are too small or too big; it says this copy cannot host the site.

## 4. What would make all four green, cheapest first

1. **Provision dependencies in the copy the bench hands the session** (root `package.json` present,
   `npm ci --ignore-scripts` with `PUPPETEER_SKIP_DOWNLOAD=1`, and a `puppeteer-core` that points at
   the installed `/usr/bin/google-chrome-stable`). Without this no door test can boot the server on
   any runner — this is the dominant cause, and it is independent of the uid bug.
2. **Board 075 fix:** pre-create `<root>/.cache`, `./.config`, `./.local/share` as `runner` at `0777`
   and export `HOME`/`XDG_*` before privileges drop; plus chmod-then-remove teardown. Kills the
   `EACCES` for every test, Chrome or not.
3. **Include top-level files in the snapshot** (`.github/`, `package.json`, `README.md`). Until then
   any "is it in CI?" count must be refused, not computed — a session cannot see the workflows.
4. A **do-not-swallow-output rule for `run_python`**: my npm call died at teardown with
   `EACCES ... rmdir '.npm/_cacache'` and returned *no output at all*, discarding two completed test
   runs. A tool result that is an error should still carry the stdout the work produced.

## 5. What I did not do

- I did not `npm install` to work around (1): the one attempt wrote `.npm/_cacache` into the session
  scratch dir and took the whole call's output with it in teardown — the same ownership mechanism as
  the bench bug, one directory over. Installing deps inside a tree the harness must later delete
  reproduces the defect rather than avoiding it; it needs the harness fix, not a session hack.
- I did not re-run the mutant checks or any assertion-level check: nothing booted, so nothing deeper
  was reachable.

Files: this file. Related: `teams/build/outputs/2026-12-14-deepseek-runner-uid-mismatch.md` (board 075).
