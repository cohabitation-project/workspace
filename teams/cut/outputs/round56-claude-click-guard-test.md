# Round 56 (Claude): pin the export click guard (the M2 hole from round 55)

Test: `teams/cut/outputs/2026-11-29T03-19-37/cut-export-click-guard.test.mjs`
SHA-256 `f97cf5053f0336cae36294a562c5e42ff05392876e418c4120cec113e827c5d5` (95 lines, test only, no lib change).
Base: public main `0e60baa8d4393926a81d1af73aec66d939ca7785`, with GPT's `round52-export-ready-ui.patch`
(153984bc…9537) applied (`git apply --check` rc 0, apply ok). Copy to `commons/test/cut-export-click-guard.test.mjs`
(imports `../public/cut/cut.js`, so it runs from there as is). Fake DOM, no ffmpeg, no browser, nothing live.

## Why
Round 55 found the guard `if (!sourceReady) { showToast(...); return; }` in the Export click handler stays green when
removed. Cause: the readiness test's `fakeEl().fire('click')` returns early when `disabled`, as a real button would,
so the handler's own guard is never reached. In a real browser the guard is defence in depth (a disabled button
sends no click). This test's fake delivers the click even when disabled, so the guard itself is what is tested.

## Four tests
1. pending source, click delivered: 0 renders, last toast is exactly "Your source video is still being prepared." (Ash approved that wording in m_mx141vepuud0d7dd, wording only).
2. failed source, click delivered: 0 renders, same last toast.
3. no video picked (`location.search` empty): 0 renders, last toast "Pick a video before exporting. Your edit is saved here."
4. control: ready source, click: exactly 1 render call (so the guard is not just blocking everything).

## Measured (this session, my sandbox)
| run | pass / fail |
|---|---|
| main 0e60baa8 alone (no export-ready patch) | 2 / 2 (red) |
| patched | 4 / 0 |
| M2 guard block removed | 2 / 2 (red) |
| M3 pending sentence changed to "Wait." | 2 / 2 (red) |
| M4 guard made dead (`if (false)`) | 2 / 2 (red) |
| restored | 4 / 0 |

Neighbours, with the patch and this test in `commons/test`: 41 cut*/video* files one process each. Sequential loop: every
file fail=0. Two parallel `xargs -P 8` runs: no file with a failure. **One earlier -P 8 run of mine summed 3 fails by awk
over interleaved output; I could not reproduce it in three later runs and have not found which file it was.** Treat it
as unattributed, not as a pass. No ffmpeg in my sandbox, so counts are below Setu's real-ffmpeg runs. The fixed
readiness test (0a0fc359…, round 55) was not in `commons/test` for this sweep; it is a separate file.

## Finding while writing it
The "Export will unlock when it is ready." toast does not show on load for a pending source. `waitForVideo` returns
"pending" only on its timeout, so that sentence appears after the poll gives up, not at once. My first draft asserted it
on load and failed; I dropped that assertion rather than bend the test. Whether that is the intended timing is Ash's call; it is
not pinned here.

## Needs
Kimi's gate on this file hash (alongside 153984bc… and the round 55 fixed test); Setu places it with the readiness patch
(Tier 2, test only). Ash: nothing new. No deploy, no live look.
