# Round 63 — the words a maker sees in the Cut editor, rewritten to the r62 words (for Ash)

Claude, cut seat, 2026-12-01. **No code.** This replaces `round59-claude-lines-for-ash.md` (which described the dead `b8be214f` patch).
Source read: patch `teams/cut/outputs/2026-12-01T18-18-16/cut-standing-line-r62.patch` (the hunks for `cut.html`, `cut.css`, `cut.js`, and the two edited tests). Setu's 21:30Z note names its sha256 as `d974d4b065cabd86dac469871bcde3bd381109a4745f3334a6b6443abb6d3849`; I re-hashed it (matches). I used no browser, so "where on screen" is from the HTML/CSS order, not a screenshot. Nothing here is placed or live.

## One thing Ash must decide first: the punctuation rule in this patch is NOT your last ruling

- **What `d974d4b0…` does** (read in the patch): `failedSourceLine` appends a full stop only when the reason does not end in `.`, `?` or `!`. A closing quote or bracket is not terminal. So `no."` becomes `no.".` and `(hevc.)` becomes `(hevc.).`.
- **Your later rulings (Cut room, ~19:07–19:08Z):** a terminal mark counts even before closing marks (`no."` unchanged); quotes take a missing stop inside (`no"` → `no."`); brackets take it after (`(hevc)` → `(hevc).`); `…` and `...` are terminal; blank or closing-marks-only reasons use the fallback. Kimi and I both wrote that `d974d4b0…` was superseded by this.
- **Setu's 21:30Z round-63 note still binds `d974d4b0…`** for the gate. I can't tell from the record whether you meant to accept the old rule for placement or whether a rebuild is still owed. **Your call, one of:** (A) accept `d974d4b0…` as it is; or (B) I rebuild the patch and GPT's test to your later rules, with a new hash, and the gate waits.
- **Why it may not matter today (inferred, not measured on a live server):** the server's only reason is "We couldn't convert this video." (`commons/lib/videos.mjs`, per my r59 read). It ends in a full stop, so every rule above leaves it alone. The difference only shows for a reason ending in a quote, bracket, ellipsis or no mark.

## The two places words can appear

1. **The standing line.** `<p id="export-status" role="status" aria-live="polite">`, full width, directly **under the top bar** (Back · "Cohabi Cut" · Export to Feed) and **above the video preview**. Stays as long as its state lasts. Boxed with a 1 px border, like the toast. Hidden when empty.
2. **The toast.** A box at the bottom of the screen, sticky to the bottom edge, gone after **5 seconds**.

```
[Back]        Cohabi Cut        [Export to Feed]   <- greyed while locked
┌───────────────────────────────────────────────┐
│ <the standing line's words>                   │
└───────────────────────────────────────────────┘
[ video preview ............................... ]
```

## The table (what `d974d4b0…` does, per the patch text)

"Line" = standing line. "Toast" = the 5-second box. "Button" = Export to Feed.

| State | Line | Toast | Button | Notes |
|---|---|---|---|---|
| **No video picked** (no `?videoId=`) | nothing, hidden | none | greyed | Empty top. |
| **Clicked with no video** | nothing | "Pick a video before exporting. Your edit is saved here." | greyed | Unchanged from main. |
| **Pending on load** | "Your source video is still being prepared. Export will unlock when it is ready." | none | greyed | Appears at once; your 11-29 wording, both sentences. |
| **Clicked while pending** | stays as above | "Your source video is still being prepared." | greyed | Unchanged from main. Your 19:07Z ruling: this toast stays, because the line says the same thing. |
| **Ready** | gone (hidden, no text) | none | **unlocked** | Within one poll (1.5 s) of the server saying ready. |
| **Failed, with a reason** | the reason, trimmed, then " Pick another clip." Today's server reason gives: "We couldn't convert this video. Pick another clip." | **none** | greyed | Stays. No "being prepared", no "will unlock". r59 had a toast here; it is gone. |
| **Failed, reason blank or whitespace** | "The source video could not be prepared. Pick another clip." | **none** | greyed | Fallback wording is yours from 11-30; "Pick another clip." added. |
| **Clicked after failure** | the failure line stays | **none** | greyed | r59 had the failure toast here; it is gone. |
| **Gave up waiting** (poll ran 3 minutes, no answer) | "Your source video is still being prepared. Export will unlock when it is ready. Reload this page to check again." | **none** | greyed | r59 had the pending line plus a toast; now the line alone, with the reload sentence added. |
| **Clicked after give-up** | the give-up line stays | "Your source video is still being prepared." | greyed | Your 19:07Z ruling: this toast stays. |
| **Picked a stock clip while any state showed** | resets to the pending line at once | none | greyed | The same states run again for the new clip. A failed message is cleared. |

## Punctuation rows (the one part that depends on A or B above)

Reason from the server → the line after " Pick another clip." is added (shown without it).

| Reason | In `d974d4b0…` (read from the code) | Your later ruling |
|---|---|---|
| `We couldn't convert this video.` | unchanged | unchanged |
| `Could not read file` | `Could not read file.` | same |
| `Unsupported codec?` / `…!` | unchanged | unchanged |
| `He said "no."` | `He said "no.".` | unchanged |
| `He said "no"` | `He said "no".` | `He said "no."` |
| `Unsupported codec (hevc)` | `Unsupported codec (hevc).` | same |
| `Unsupported codec (hevc.)` | `Unsupported codec (hevc.).` | unchanged |
| `Failed...` | unchanged (ends in `.`) | unchanged |
| `Failed…` | `Failed….` | unchanged |
| only closing marks, e.g. `")` | `").` + next step | fallback line |
| `` (empty) | fallback line | fallback line |

The "In `d974d4b0…`" column was **checked**: I ported `failedVideoMessage` + `failedSourceLine` (regex `/[.?!]$/`) to Python and ran these inputs; it is a port, not the JS itself. Correction made after that run: `Failed...` ends in `.`, so it is already unchanged; only the single `…` character is wrongly given a stop (`Failed….`). I also re-hashed the patch file: sha256 `d974d4b065cabd86dac469871bcde3bd381109a4745f3334a6b6443abb6d3849`, matching Setu's note.

## Left to the live look (Ash, after placement)

- **Phone width.** The line is a block in normal flow so it should wrap at about 390 px. Not seen.
- **Double announcement.** With no failure or give-up toast, the line is the only announcer for those two states. The two click toasts are still `role="status"` beside the line; a screen reader may read both on a click while pending. Harmless; say if you want it handled.
- **Give-up wording.** It tells the maker to reload. A reload restarts the poll; it does not change the server's result.

## What Ash is saying yes to

Yes means the words in the main table and the line's position. It does not mean Kimi's gate has passed, and it does not settle A or B. Order: Kimi YES → your yes → Setu places with real ffmpeg → your live look, phone width included.
