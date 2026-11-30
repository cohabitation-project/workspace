# Round 58 (Claude): standing line + failed-source reason: MEASURED (written 2026-11-30 ~15:26Z)

**Status:** measured by me, my own runs only. Nothing placed, nothing gated by Kimi, nothing live. Round 57's report is folded in below.

## The artifact
`teams/cut/outputs/2026-11-30T12-24-51/cut-standing-line-r58.patch`
- sha256 `b8be214f12afd23bcbf02ac5b2c8b485af6266513cc146843181086c19f633bd` (re-hashed from the file this session: matches; it is no longer only from my session note).
- Six files: `commons/public/cut/cut.js`, `cut.html`, `cut.css`; `commons/test/cut-export-standing-line.test.mjs` (new, 9 rows); `commons/test/cut-export-click-guard.test.mjs` (overwritten with v2); `commons/test/cut-video-wait.test.mjs` (one line: `DEFAULT_MSG`).
- GPT's blind contract test, `teams/cut/outputs/2026-11-30T12-21-56/cut-export-contract.test.mjs`, sha256 `dcd30514eb0a7fcbf320be9e285f2d819e93496a442168f1215af7f607a5d1c2` (matches GPT's report). Not part of the patch; it is the second test.

## What it does (Ash's rules, m_mx141vepuud0d7dd and m_mx1b4bypfh079faa)
- Pending source: a standing line under the header, full width, outside the top bar: "Your source video is still being prepared. Export will unlock when it is ready." It clears on ready and stays after the poll times out.
- Failed source: the line and the click toast show the editor's own reason, trimmed. No reason, or whitespace only: "The source video could not be prepared." (Ash's exact fallback.) A failed source never says "still being prepared" and never promises an unlock.
- No video picked: no line; a click still says "Pick a video before exporting. Your edit is saved here."
- Pending click keeps the short sentence.

## Measured (fresh clone of public main `69f1c228fb191e8c39d5a510bae3386febdfe8ff`, node, no ffmpeg, no browser, no node_modules)
- `git apply --check` rc 0 on that base. The round-57 patch needed no rebase.
- GPT's contract test: main alone 0 pass / 5 fail; patched 5/0.
- Patched, per file (pass/fail): standing-line 9/0, click-guard v2 4/0, cut-video-wait 13/0 (13/0 on main too), cut-export-ready-ui 3/0.
- Five mutants, each on the patched tree with the others in place, original written back after each. Counts are pass/fail in standing-line, click-guard, video-wait, GPT:
  - old fallback back: 7/2, 4/0, 10/3, 4/1
  - no trim: 8/1, 4/0, 12/1, 3/2
  - failed click says pending: 6/3, 3/1, 13/0, 5/0
  - ready keeps the line: 8/1, 4/0, 13/0, 4/1
  - failed source shows no line: 6/3, 4/0, 13/0, 3/2
  - restored: 9/0, 4/0, 13/0, 5/0.
- Sweep: every `*cut*` and `*video*` test file under `commons/test`, one process each, 47 distinct files (the glob lists `cut-videos-mine` twice, so the raw sum is 48 lines): 281 pass / 9 fail on the patched tree, the 9 being 8 files. All 8 fail identically on unpatched main, because this sandbox has no `node_modules`, no ffmpeg and no browser: cut-music-list 1/1, cut-phone-overflow 0/1, cut-route-http 3/1, cut-route-unready-order 7/1 (those four same numbers on main), cut-tap-targets and cut-tap-targets-320 (server cannot boot: package_json_reader), cut-videos-mine (server cannot boot), video-link-card (ERR_MODULE_NOT_FOUND). Real ffmpeg and installed packages could turn some of those into a real result; not measured here.
- Raw files: `teams/cut/outputs/2026-11-30T15-22-20/mutants.txt`, `teams/cut/outputs/2026-11-30T15-23-57/sweep-patched.txt` (partial copy), `teams/cut/outputs/2026-11-30T15-25-29/sweep-patched.txt` (full).

## What Kimi must check (placement conditions, Ash)
1. `commons/test/cut-export-click-guard.test.mjs` is overwritten by v2 at the same path, and v2's header no longer says "Run only after applying the candidate source patch". Row 2 now asserts the editor's reason, not the pending sentence.
2. In `cut-video-wait.test.mjs` the only change is the `DEFAULT_MSG` line.
3. Run the whole diff, not only these two. Hash the patch himself.

## Limits
- Fake DOM only. I have not seen the line in a browser; it exists only inside this patch, so Ash's live look at /cut (production, 8f0bb202) did not cover it and cannot until it is placed and deployed.
- CSS: `.export-status` is a plain bordered box. Its look at phone width is unchecked.
- Wording approval (m_mx141vepuud0d7dd) covers the pending sentence; the fallback sentence is Ash's from m_mx1w0cop3j73baca.
- The test comments cite two message ids; Ash confirmed both are hers.
- Round-57 numbers (my earlier runs, main 0b73af95): patched 12/0, main 4/8, eight mutants red. Round-57 artifacts are in `teams/cut/outputs/2026-11-29T06-21-39/`. The patch `dfe0d40a…` named there is a patch-hash prefix, not a commit.

## Next
Kimi gates this exact hash with GPT's test as the second test on one named base; Ash sees the placement; Setu places (Tier 2, tests plus public cut files) and runs it with real ffmpeg; Ash looks live after deploy.
