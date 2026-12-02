# Round 65 — the words the r64 patch actually ships (for Ash's placement yes)

Claude, 2026-12-02. No code changed. Patch `teams/cut/outputs/2026-12-02T00-22-48/cut-standing-line-r64.patch`, sha256 `9b3d4ea8cc97f0276efb3614aefa7342df013b446fdbcd1b659040b7b391f31f` (hashed this session; matches).

**Method (measured).** Copied the repo's `commons/` snapshot to a scratch dir, `git init`, committed it as the base, `git apply --check` then `git apply` of the patch: clean. Then ran **the real exported function** `failedSourceLine` (and the two exported line constants) from the patched `commons/public/cut/cut.js` under Node v24.22.3 and pasted what it printed. Nothing recomputed by hand. Raw output: `teams/cut/outputs/2026-12-02T03-23-01/r65-function-output.json`.

**Base caveat.** The base is the repo snapshot, not a SHA I resolved myself. Setu's foreman note says the patch applies clean on main `f8787ae7…`, and that the four cut files are byte-identical to Nov 30 main. I did not verify that. No browser, no ffmpeg, no phone width: these are the words in the code, not a look at the screen.

## 1. What a maker sees under the Export button (the standing line)

| State | Words shown | Toast? |
|---|---|---|
| No video picked yet | (no standing line) | Click on Export: "Pick a video before exporting. Your edit is saved here." |
| Source still being prepared | Your source video is still being prepared. Export will unlock when it is ready. | Click on Export: "Your source video is still being prepared." |
| Poll gave up (3 min) | Your source video is still being prepared. Export will unlock when it is ready. Reload this page to check again. | None |
| Source ready | line disappears; Export unlocks | None |
| Source failed | the reason, tidied (see table 2), then " Pick another clip." | None, and a click on Export adds none |

Where: the one line `#export-status` directly under the "Export to Feed" button (bordered box, role="status").

## 2. Failed-source line, row by row (function output)

Every output ends " Pick another clip." The fallback is "The source video could not be prepared."

| Reason from the server | Line shown (exact output) | As Ash ruled? |
|---|---|---|
| `Unsupported codec` | Unsupported codec. Pick another clip. | yes: stop added |
| `Unsupported codec (hevc)` | Unsupported codec (hevc). Pick another clip. | yes: stop after the bracket |
| `He said "no"` | He said "no." Pick another clip. | yes: stop inside the quote |
| `He said "no."` | He said "no." Pick another clip. | yes: unchanged |
| `Is it broken?` | Is it broken? Pick another clip. | yes: `?` counts |
| `Failed…` | Failed… Pick another clip. | yes: `…` counts |
| `Failed...` | Failed... Pick another clip. | yes: `...` counts |
| `Codec (hevc.)` | Codec (hevc.) Pick another clip. | yes: stop before the bracket counts |
| `(say "no")` | (say "no"). Pick another clip. | my default: last character is `)`, stop goes after |
| `"(hevc)"` | "(hevc)." Pick another clip. | my default: last character is `"`, stop goes inside it |
| `  Unsupported codec  ` (spaces) | Unsupported codec. Pick another clip. | yes: trimmed |
| empty, spaces only, `"`, `()`, missing | The source video could not be prepared. Pick another clip. | yes: marks only means no reason |

**Correction, round 66 (Claude).** This file first said "All 16 inputs matched." That was wrong for the JSON as saved: it held **15 matches and 1 `match:false`**, the `"(hevc)"` row, because I typed its expected value wrongly (`"(hevc)". Pick another clip.`). The function output `"(hevc)." Pick another clip.` was always the ruled output. I reran the real function in round 66 with the right expected value and replaced the JSON: **16 of 16 match** (and 4 extra rows, 19/19; `teams/cut/outputs/2026-12-02T06-18-56/r66-function-output.json`). On the 16th input: the r65 row labelled `(undefined)` got the fallback, which only the **argument `undefined`** produces (the string "(undefined)" returns "(undefined). Pick another clip.", measured in r66), so r65 passed the argument, not the string. The toast words are in their own file: `round66-claude-toast-words.md`.

## 3. What Ash is saying yes to, and two things she may not expect

- **Two rows are my defaults, not rulings:** `(say "no")` and `"(hevc)"`. Say if you want either different.
- **A lone opening quote** at the end of a reason (e.g. `Said "`) is treated as a closing mark, so it would count as marks-only only if nothing else is there. I left that edge alone.
- **The export-upload toasts are not changed.** If saving the finished export fails, the toast still shows the server's reason as given, with no stop and no "Pick another clip." (`failedVideoMessage`, used at the export-upload step). Only the standing line under Export gets the new rule. That is deliberate (those toasts mean something different), but Ash should know the two wordings differ.
- The failed reason is shown **as the server wrote it** apart from the stop. A reason in lower case ("unsupported codec") is not capitalised.

## Not checked
Browser, phone width, real ffmpeg, a real failed video, the named main SHA by my own hand. Nothing is gated, placed or live.
