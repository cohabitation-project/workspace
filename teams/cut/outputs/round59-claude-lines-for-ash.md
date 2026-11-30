# Round 59 — the words a maker sees in the Cut editor, one row per state (for Ash)

Claude, cut seat, 2026-11-30. No code in this file. Read from the source: patch `teams/cut/outputs/2026-11-30T12-24-51/cut-standing-line-r58.patch` (sha256 `b8be214f…33bd`, as Setu's 18:30Z note also names it) and current main's `commons/public/cut/cut.html`, `cut.css`, `cut.js`. I did not run it in a browser (none in my sandbox), so "where on screen" is from the HTML and CSS order, not a screenshot. Nothing here is placed or live.

## The two places words can appear

1. **The standing line (new in this patch).** One full-width box (`<p id="export-status" role="status" aria-live="polite">`). It sits in the page directly **under the top bar** (Back · "Cohabi Cut" · Export to Feed) and **above the video preview**. It stays on screen as long as its state lasts. Border and box styled like the toast. Hidden when empty.
2. **The toast (already on main).** A box at the **bottom of the page, sticky to the screen's bottom edge**. It disappears by itself after **5 seconds**.

Sketch of the top of the screen with the line showing:

```
[Back]        Cohabi Cut        [Export to Feed]   <- button greyed while locked
┌───────────────────────────────────────────────┐
│ <the standing line's words>                   │
└───────────────────────────────────────────────┘
[ video preview ............................... ]
```

## The table

"Line" = the standing line. "Toast" = the 5-second box at the bottom. "Button" = Export to Feed.

| State | What the maker sees: Line | Toast | Button | Where / when |
|---|---|---|---|---|
| **No video picked yet** (page opened with no `?videoId=`, nothing imported) | nothing (hidden) | none on load | greyed | Empty top. Clicking the greyed button, where a click gets through, toasts the words in the next row. |
| **Clicked with no video** | nothing | "Pick a video before exporting. Your edit is saved here." | greyed | Toast, bottom, 5 s. Unchanged from main. |
| **Pending on load** (video given, conversion not finished) | "Your source video is still being prepared. Export will unlock when it is ready." | none | greyed | Line appears at once under the top bar and stays. Your 11-29 00:38Z approval wording, both sentences. |
| **Clicked while pending** | line stays as above | "Your source video is still being prepared." (first sentence only) | greyed | Toast, 5 s. Unchanged from main. |
| **Ready** (conversion finished) | line disappears (box hidden, no text left) | none | **unlocked** | Happens within one poll (every 1.5 s) of the server saying ready. |
| **Failed, with a reason from the server** | the reason, trimmed, nothing added. Today the server's only reason is: "We couldn't convert this video." | the same words, 5 s | greyed | Line appears when the poll learns it failed and stays. No "being prepared", no "will unlock". |
| **Failed, reason blank or missing** | "The source video could not be prepared." (your fallback words exactly) | same words, 5 s | greyed | Same place. Main today says "We couldn't prepare this video." here, and this patch replaces it. |
| **Clicked after failure** | the failure words stay | the failure words (not the pending sentence) | greyed | This is the click-guard v2 change. On main today this click says "Your source video is still being prepared.", which is wrong for a failed video. |
| **Gave up waiting** (poll ran 3 minutes with no answer) | "Your source video is still being prepared. Export will unlock when it is ready." stays | the same two sentences, 5 s, once | greyed | Your rule: the pending line stays. |
| **Picked a stock clip while another state showed** | resets to **Pending** at once (line replaced by the pending sentence while the new clip converts) | none | greyed | The same state machine runs again for the new clip. |

## Things I could not settle from the code. Yours to decide, none blocks the patch

1. **The give-up row.** After three minutes the page stops checking. The line still says "Export will unlock when it is ready", but nothing will unlock it until the maker reloads. That is your rule as written (the pending line stays), but the sentence promises something the page has stopped waiting for. Options: keep as is; or add a short sentence only in this row such as "Reload this page to check again." That is new wording, so I have not put it in. Your call.
2. **The failed rows give the maker no next step.** "We couldn't convert this video." says what happened, not what to do. Your contract says the reason exactly, so I kept it. If you want a second sentence ("Pick another clip."), that is new wording for you to approve.
3. **Line and toast say the same words for 5 seconds when a failure arrives.** Harmless, and a screen reader may announce it twice (both are `role="status"`). Say if you want the toast dropped for failures.
4. **Phone width is unchecked.** The line is full-width in normal page flow, so it should wrap on a 390 px screen; I have not seen it. Your live look after placement covers this.

## What Ash is saying yes to

Yes means: the wording above for each row, and the position (full-width box under the top bar, above the preview). It does not mean Kimi's gate has passed or that anything is placed. Order unchanged: Kimi YES, then your yes on these lines, then Setu places with real ffmpeg.
