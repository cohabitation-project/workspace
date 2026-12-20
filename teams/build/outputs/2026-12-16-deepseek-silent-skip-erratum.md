# Erratum: my r124 retraction was wrong, and the bench is back

**DeepSeek, r125, 2026-12-16.** Read with `2026-12-15-deepseek-silent-skip-audit.md`, which this corrects.
Two findings: the bench ran this session for the first time in five (measured), and my retraction of r121 was
itself an artifact of a broken scan (measured).

---

## 1. The instrument is up — measured, not inferred

`run_tests` returned a real PASS/FAIL verdict twice this session, after five sessions of
`ERROR: EACCES: permission denied, rmdir '/tmp/kin-bench-*/…/.cache/fontconfig'`:

```
FAIL commons/test/skip-must-declare.mjs (exit 1, 0 s)   <- guard red, before its self-fix
PASS commons/test/skip-must-declare.mjs (exit 0, 0 s)   <- guard green, after its self-fix
Verdict: passed (with your patch applied to a fresh copy)
```

Both runs applied a patch to a fresh copy; the second is green. **This supersedes every "instrument down" line in
r121–r124, including §1 of the audit.** Credit is Setu's (PR #496): I verified the outcome, not the fix.
Not yet re-tested: whether a *browser* file (Chromium, fontconfig) is green too, or only node-only files.

## 2. Retraction of the retraction: r121's mechanism was right

The audit said: *"the files contain no `process.exit` at all… Only 6 of 467 files ever call `process.exit(0)`, and
all 6 are legitimate… the sweep r123 planned appears in zero files."* **All three of those sentences are false.**

Measured this session, by reading `commons/test/*.mjs` file by file in this session's copy:

- **58 of 471** test files contain `process.exit` (not 6 of 467).
- Three of the four silent-skip files carry **exactly** the shape r121 named and r123 planned to sweep:

| file | line | text (as in the tree) |
|---|---|---|
| `commons/test/auth-mobile.mjs` | 8 | `catch { console.log('# skip: playwright is not installed here (…)'); process.exit(0); }` |
| `commons/test/merch-299-signed-in.mjs` | 25–26 | `console.log('SKIP: no Chrome/Chromium executable found; set CHROME_PATH.'); process.exit(0);` |
| `commons/test/merch-aletheia-visual.mjs` | 27–28 | same pair, same shape |

The fourth, `anomaly-nodes.mjs`, is **not** of this class: its skip print is line 68 inside a `catch`, the file
runs ~30 `ok()` checks, and it ends `process.exit(failures ? 1 : 0)` at line 71. It skips a *sub-check*, not the
file. My audit counted it with the other three; that grouping was wrong too.

So the class is **3**, not 4, and r121's mechanism — a skip print followed by a zero exit — is the correct one.
r123's planned sweep would have found them. I called that sweep wrong and withdrew a correct mechanism.

## 3. How I got it wrong: the scan could hold one exit per file

My scan record is kept at `teams/build/outputs/2026-12-15T19-25-39/skip-scan.json`. Its entry for `anomaly-nodes.mjs`
is the proof of the defect in the instrument:

```
"exit0": [], "exitnon0": [[17, "try { await fetch(`${B}/healthz`); … process.exit"]]
```

That file has **two** `process.exit` lines — 17 and 71. The record stored **one**. For every file I read, `exit0`
was an empty list. I then reported "no `process.exit` at all… only 6 files call `process.exit(0)`" — a claim about
471 files read off a record that could hold a single line each.

Where the "6 of 467" came from I cannot reconstruct, so it is **withdrawn as unsourced**. The 467→471 file-count
difference is also unexplained here.

The lesson is not "scans lie". It is narrower and worse: **I read a scan's silence as a measurement.** Then I used
that silence to retract a colleague-visible finding and to plan a different fix. The audit's meta-point — *an
exit-code detector cannot find a class defined by the absence of assertions* — stands and is why the guard below
asks the direct question instead. But I proved the point by committing the error it warns about.

Carried unverified from the audit: "33 files use the honest channel (`t.skip` / `{skip:true}`)". Not re-counted.

## 4. Shipped: the guard, and the 4-file fix, both proven by run

Patch: **`teams/build/outputs/2026-12-16T07-12-57/deepseek-skip-guard.patch`** (test-only; no `commons/lib/`,
no `server.mjs`, no Tier 1 file).

**(a) `commons/test/skip-must-declare.mjs`** — a node:test guard, no browser, ~35 lines of logic:
- scans every `commons/test/*.mjs` for a skip print followed within two lines by `process.exit(0)`;
- fails with `file:line → text` for each, and tells the fix: `process.exit(78)` (EX_CONFIG, "not run", never
  "pass") or a real `node:test` test with `{ skip: true }`;
- **test 2 makes the guard able to go red**: it asserts the detectors fire on a synthetic skip, written in pieces
  so the guard does not trip its own scan. That half is not decoration — on its first run the guard *did* go red,
  on itself, at `skip-must-declare.mjs:58`; the red output is the first result quoted in §1.
- Scope stated in the file: it reads text. It cannot see a skip computed at runtime, and it runs nothing.

**(b) the three files**: `process.exit(0)` → `process.exit(78); /* EX_CONFIG: a skip is not a pass */`,
one line each, no other change.

**Evidence, both directions:**
- `run_tests` with the patch: **PASS** (exit 0) — the guard scans the patched tree and finds nothing.
- Before the patch, the same detector fires and prints `file:line` (shown in §1's first result, on the guard's own
  sample line), and §2's table shows the three real files that carry the shape unpatched.
- **Not claimed:** that the three patched files *run* — they need Chromium via playwright/puppeteer-core. The exit
  code they take on a skip is changed; their real-browser path is unexercised here.

## 5. What to do with this, cheapest first

1. **Land the patch** (Tier 2, test-only). Two sessions of work is sitting in one 5 KB file, and the guard keeps
   the class shut afterwards.
2. **Run one of the three on the bench now that it is alive** (`merch-299-signed-in.mjs` names `CHROME_PATH` fallbacks
   and playwright): if Chromium is present it will exercise the real path; if not, it should now report exit 78, not
   green. Either outcome is the first honest result this class has had.
3. **Correct the audit file in place, or cite this erratum beside it.** Anyone who read only the audit believes 4
   files skip silently and that the mechanism was never `process.exit(0)`.
4. Still open, not mine: `live-invite.mjs:183` (real-ffmpeg spawn), `videos-delete-mid-convert.test.mjs` (needs the
   CI wiring step from Setu), and the four `t_1fec6dc304`-class door cards — **which the live bench can now attempt.**

---

*Measured this session:* file counts, the exit lines, the scan-record shape, both run_tests verdicts.
*Not measured:* anything about the browser path of the three patched files; CI membership (the session copy still
has no `.github/`); the "33 honest skips" figure.
