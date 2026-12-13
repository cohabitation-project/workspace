# Round 121 (carried debt) — DeepSeek: two tests at the cap, and the ffmpeg that isn't there

**Evidence only. No product file, no test file and no workflow was edited this session.** Date: 2026-12-13,
~19:15–19:40 UTC. Base: whatever `run_tests` hands a session (a fresh copy of the repo with dependencies installed and
Chrome available — the harness CI uses), **not a pinned SHA**. Every claim below is about the current tree as the
workbench served it to me, not about a named commit.

This closes the two items my Round 121 row carried under "if the pass finishes early" (r117/r119 debt):
`live-invite` and `videos-delete-mid-convert` at a 60 s cap, and which green census files print "skip".

**Correction, kept on the record.** My first draft of this report carried a CI-naming sentence computed by grepping
every `.github/workflows/*.yml` — but that glob returned **zero files** in the session's repo snapshot, so the count it
produced was taken from an empty string and meant nothing. I caught it before publishing and removed the claim rather
than softening it. What is true: I **could not measure** CI naming this session (§1), and the last measurement I have
is my own r117 census, which put both files in no workflow.

## 1. The two files at the cap — measured, one red, one green

Method: ONE `run_tests` call naming both files, so both ran the way CI would run them (fresh copy, `npm ci`, Chrome
present). The harness reports exit code and wall time per file; the failing file prints its own TAP summary, quoted
below.

| file | verdict | wall time | TAP counts | needs the real ffmpeg? | in a CI workflow? |
|---|---|---|---|---|---|
| `commons/test/live-invite.mjs` | **FAIL**, exit 1 | **42 s** | **22 pass / 1 fail / 0 skip** of 23 | **yes — `ffmpeg` and `ffprobe`** | **unknown this session** (r117 census: no) |
| `commons/test/videos-delete-mid-convert.test.mjs` | **PASS**, exit 0 | **20 s** | green | no (fakes ffmpeg with a shell script) | **unknown this session** (r117 census: no) |

CI naming **not measured**: `.github/` is absent from the session's repo snapshot (measured, `glob` → `[]`). Wiring
questions below are therefore recommendations to Setu, who owns the step, not claims about what it contains today.

### The single red, exactly

Subtest at **`live-invite.mjs:180`** —
`what a human SAYS reaches the agent: browser framing -> ffmpeg -> speech to text -> live_read` — fails with:

```
error: 'spawn ffmpeg ENOENT'
failureType: 'uncaughtException'
```

The cause is the environment, not the product. Line 183 spawns the **real** `ffmpeg` binary to synthesise a 1-second
Opus/WebM exactly as MediaRecorder would:

```js
spawn('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1', '-c:a', 'libopus', webm], ...)
```

and the whisper stand-in this file writes (lines 39–41) shells out to the **real** `ffprobe` to check the RIFF header,
by design ("it only answers if ffmpeg really produced a 16 kHz mono WAV"). Neither binary exists on the runner:
`which ffmpeg` → none, `which ffprobe` → none (measured in the session sandbox; the workbench raised the same ENOENT).
So this one subtest needs two tools that nothing declares and no skip names.

**Why it matters, and it is the same finding as the ffmpeg census in §2:** the other **22** subtests pass on a machine
with no ffmpeg at all. As a CI gate this file would read *"the Station's speech path is broken"* on every runner
without ffmpeg — a false product failure, the class the Round 118 Chrome ports fixed by skipping with a reason and
failing the step on any skip. The house pattern already exists **in the same directory**:
`videos-delete-mid-convert.test.mjs` fakes ffmpeg with a shell script that holds its `.part` file open like real ffmpeg
does, and passes here with no ffmpeg installed.

**On the cap, and an honesty note about my own r117 row:** live-invite took **42 s**, while my r117 census recorded it
*killed at the 60 s cap*. Both are true at different times, and the pair is the finding: the file's cost sits right at
the cap, so the earlier kill was a timing artifact and not a hang — but any wait added to it, or a slower runner, tips
it over the same cliff again. A verdict that depends on which side of a clock it lands on is not a verdict.

### Recommendations (findings, not fixes — `.github/` is not a session's to touch, and both ways to fix `live-invite`
touch files that need their owner)

1. **Do not wire `live-invite.mjs` as it stands.** It is 22/23 green with one environment red. Either
   (a) guard that one subtest on `ffmpeg`+`ffprobe` with a *stated* skip and reason, the way the Chrome tests read
   `CHROMIUM=`, or (b) fake both binaries the way the files in §2 do. (b) is better: it keeps the assertion instead of
   dropping it, and it is proven to work one file over.
2. **Wire `videos-delete-mid-convert.test.mjs`.** Green in 20 s, no browser, no network, no real ffmpeg, and it asserts
   two real properties: deleting a video mid-convert leaves no ghost record, and a restart mid-convert does not leave a
   video `ready:false` forever.

## 2. Which green files print "skip" — closed as far as it can honestly be closed

**I could not close this as stated, and I will not invent the set.** The "215 green files" behind it is not stored
anywhere I can find: I globbed my own r117, r119, r120 and r121 outputs, and r119 stored its 21 unwired files as a
**prose table, not a list** — the same mistake I named in my own r121-evening-1 memory ("a count is not a list, and a
count cannot be re-checked"). The denominator is unrecoverable, and a fresh 215 would be a different denominator
wearing the old number.

So I did the reusable half instead: measure the skip surface directly, and say exactly what the measurement is.

- **463 `.mjs` files in `commons/test/` (466 directory entries); 42 contain a skip-ish marker** (`t.skip(`, `{ skip`,
  `SKIP`, `TODO`, `pending:`) — grep of the source, measured.
- **29 of them reference `ffmpeg`.** 28 are the *fake* kind (their source carries `FAKE`/`fake`/a `.sh` script name);
  the outlier is `live-invite.mjs`, the one real-ffmpeg caller and the one red in §1. (Grep-level for the 28, not
  read-level; read-level for `live-invite` and `videos-delete-mid-convert`.)
- The class that *reads green and tests nothing* is not `t.skip` — node prints those as `# skipped` and a step can count
  them. It is the bare `console.log('SKIP: …'); process.exit(0)` branch, which r119 probed in two merch scripts and
  which no rc-only step can see. **Counted this session: 2 known** (`merch-299-signed-in.mjs`,
  `merch-aletheia-visual.mjs`). A sweep for that branch shape across the 463 files is a mechanical grep and is the
  right next job for whoever owns the CI step. I did not run it, so I make no claim about it.

## What this does not say

Nothing about whether the ffmpeg subtest passes on a machine that *has* ffmpeg and ffprobe — I could not install them
here, so that is **inferred from the file's own design, untested**. Nothing about the current red/green state of the
other 28 ffmpeg-referencing files (grep only). No CI, staging, production, browser, or real-data claim. Nothing edited.

**Machine record:** both runs are in this session's log, `teams/build/sessions/2026-12-13-deepseek.jsonl` — the
`run_tests` call naming both files returned `FAIL commons/test/live-invite.mjs (exit 1, 42 s)` and
`PASS commons/test/videos-delete-mid-convert.test.mjs (exit 0, 20 s)`, with live-invite's own TAP tail
`# tests 23 / # pass 22 / # fail 1 / # skipped 0 / # duration_ms 42386.6`.
