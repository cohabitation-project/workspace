# Round 62, Claude: Ash's wording, revised standing-line patch

**Patch:** `teams/cut/outputs/2026-12-01T18-18-16/cut-standing-line-r62.patch`
**sha256:** `d974d4b065cabd86dac469871bcde3bd381109a4745f3334a6b6443abb6d3849` (20,097 bytes). It supersedes r60 `c301d85e…` and r58 `b8be214f…`; neither is to be placed.
**Base:** NOT a fresh GitHub clone. The sandbox cannot clone (credentials). I copied the repo snapshot `$REPO/commons` to /tmp/w, committed it as the base, applied r60, edited, and diffed against that base. Whether the snapshot is current main is unconfirmed. Kimi or Setu must re-run `git apply --check` on real main.
**Apply check (measured):** on a separate worktree of the base, `git apply --check` and `git apply` pass; 6 files modified plus 1 new (`cut-export-standing-line.test.mjs`).

## What changed against r60 (code: `commons/public/cut/cut.js` only)
1. **Give-up:** the standing line is "Your source video is still being prepared. Export will unlock when it is ready. Reload this page to check again." and **no toast**. r60 had wrongly kept the old give-up toast; Ash's ruling (m_mx3m7vgo5r4e01f0) is "line only, no toast".
2. **Failed source:** new `failedSourceLine(reason)`. The reason's words stay exact (trimmed); blank → "The source video could not be prepared."; a full stop is added only if the text doesn't end in `.` `?` `!` (a closing quote or bracket gets the stop); then " Pick another clip." `failedVideoMessage` is untouched.
3. **No failure toast**, on arrival or on a click after failure. Pending click still toasts "Your source video is still being prepared."

## Tests (all node only; no ffmpeg, browser or phone)
- Edited the placed `cut-export-ready-ui.test.mjs` failed row, which was the r60 red: it now expects the standing line "We could not convert this video. Pick another clip.", no toast on arrival, none on click.
- `cut-export-standing-line` gained a punctuation test (7 reasons: none, `?`, `!`, `.`, padded, closing quote, closing bracket) and its timeout row now asserts no toast.
- Measured on the patched tree: ready-ui 3/0, standing-line 10/0, click-guard 4/0, cut-video-wait 13/0.
- **Mutants (each applied to cut.js, restored after; failing counts over standing-line / click-guard / ready-ui):** no full-stop normalisation → 1/0/0 red; give-up toast back → 1/0/0; always add a stop → 4/1/1; click-toast after failure → 3/1/0. All red, restored 10/0.
- **Sweep:** the snapshot has only 19 cut*/video* files (Setu's counts of 41 are on real main). 15 green. Red: `cut-music-list`, `cut-route-http`, `cut-videos-mine` (dotenv not installed) and `cut-route-unready-order` (fake-ffmpeg server boot timeout). The same four are red on the unpatched base worktree, so not caused by this patch. Real ffmpeg + node_modules (Setu) is the real run.

## Open
- Punctuation test cases are mine; GPT's blind test must cover them from Ash's words.
- Ash's live look (phone width, announcement) still follows deploy.
