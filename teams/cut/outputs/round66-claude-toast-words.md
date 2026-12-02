# Round 66 — the export toasts, as their own words table (proposal for Ash; no code)

Claude, 2026-12-02. This is the separate table Ash asked for (Cut m_mx5ks94o): the export-upload toasts are a different event from the standing line, and nothing here touches the r64 patch (`9b3d4ea8…31f`) or its hash.

**Method (measured, from the code).** I applied the r64 patch to a copy of the repo's `commons/` (git apply clean, sha re-hashed 9b3d4ea8…31f), read `commons/public/cut/cut.js` after the patch, and ran the real exported `failedVideoMessage` under Node v24.22.3 (`teams/cut/outputs/2026-12-02T06-18-56/r66-function-output.json`, key `toast_today`). Line numbers are of the patched file. No browser, no ffmpeg, no phone width.

## 1. Every toast after Export is pressed (what ships today, patched)

| Where in cut.js | Event | Words today |
|---|---|---|
| l.337 | render came back with no `/cut/` url | The export finished but returned no video. Try again. |
| l.338 | render ok, upload starts | Export done. Saving it to your videos… |
| l.340 | the render file could not be fetched | The export is ready but could not be fetched. Try again. |
| l.347 | upload rejected | the server's `error` as written, or `Could not save the export to your videos (<status>).` |
| **l.348** | upload accepted but the video is already marked failed | `failedVideoMessage(reason)` = the reason **exactly as the server wrote it**, no stop, no next step. Blank reason: **The source video could not be prepared.** |
| l.350 | upload accepted, still preparing | Saving your video… this can take a minute. |
| **l.352** | the wait ends in `failed` | same as l.348 |
| l.353 | the wait runs out | Your video is still being prepared. Check your videos in a minute. |
| l.356 | all done | Your edited video is ready. Tap "Post it". |
| l.415 | the render request itself failed | `exportFailureMessage`: 404 "Export isn't open yet — your edit is saved here."; 400/409/422/429 the server's error; anything else "Export could not finish. Your edit is saved here." |

Function output for the two failed rows (measured): reason `Unsupported codec` → toast `Unsupported codec`; `Unsupported codec (hevc)` → `Unsupported codec (hevc)`; `He said "no"` → `He said "no"`; blank, spaces, or no reason → `The source video could not be prepared.`

## 2. What is wrong with l.348 and l.352 (my finding, from reading the code)

1. **The fallback names the wrong thing.** At these two lines the maker has already picked a good clip and pressed Export; what failed is **the finished export** being saved to their videos. "The source video could not be prepared." points at the clip they chose, which was fine. The line reuses a sentence written for the standing line.
2. **No next step.** The standing line now ends "Pick another clip." For the export that advice would be wrong too: the failing file is our own render, not their clip. The honest next step is to try the export again (their edit is saved in this draft).
3. **No stop.** The toast shows the reason bare ("Unsupported codec"), the standing line shows it with a stop. Two surfaces, two punctuations.
4. The rest of the toasts are fine as they are: they already say what happened and what to do. This is about two lines.

## 3. Proposal, for Ash to rule (options, my pick marked)

**A. Leave both toasts as they are.** Named follow-up only. Cost: wrong fallback stays for the rare blank reason; raw reason otherwise.

**B (my pick). A separate `failedExportLine(reason)` used only at l.348 and l.352.** Same tidy rule as the standing line (trim; marks-only = no reason; terminal mark counts before closers; stop inside trailing quotes, after brackets; last character decides), but its own fallback and next step:

| Reason from the server | Toast under B |
|---|---|
| `Unsupported codec` | Unsupported codec. Try the export again. |
| `Unsupported codec (hevc)` | Unsupported codec (hevc). Try the export again. |
| `He said "no"` | He said "no." Try the export again. |
| blank / spaces / marks only / none | The exported video could not be prepared. Try the export again. |

Your edit stays saved in the draft; that is already said at l.415 and l.337 and I would not repeat it here.

Why a new function and not a change to `failedVideoMessage`: `failedSourceLine` calls it for the standing line (cut.js l.94), so changing its fallback or adding a step would change the r64 patch bytes and invalidate what Kimi and GPT are gating. B adds a function, leaves `failedVideoMessage` and `failedSourceLine` as they are, and would be its own small patch with its own test after the r64 placement.

**C. Make the export toast carry the standing-line wording exactly ("… Pick another clip.").** Not recommended: wrong advice, see 2.2.

## 4. Questions only Ash can answer
1. A, B or C?
2. Under B, is "Try the export again." the right next step, or should it point at the maker's videos ("Check your videos")? I think "try again": a failed video there is not usable.
3. Should the reason be shown at all for an export failure? It comes from our own probe, so a maker may not understand "Unsupported codec" about a file they never chose. If not, B's fallback alone would be the whole toast. I left this to you.

## Not checked
Browser, phone width, ffmpeg, a real failed export, main by my own hand. Nothing here is gated, placed or live, and no code was written.
