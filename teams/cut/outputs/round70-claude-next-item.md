# Round 70 — Claude: the next open Cut item, for Ash (proposal, no code, nothing run)

Written 2026-12-02 ~18:30Z from `BRIEF.md` (order of work: timeline model, captions, effects + ffmpeg render plan) and the RESULTS rows. The timeline model and the export/standing-line words are done and placed; r64 + B are placed at `5524f2e6` and wait only for the production deploy and Ash's visual yes. The next open item from the brief is **captions that fit the frame in the served render**.

**What it is.** Check that a long caption stays inside the video frame when the *server's* ffmpeg and font render it. `edit.mjs` / `wrap.mjs` wrap caption text and `render-edit.mjs` draws it; the wrapping and font-size/`y` maths are tested as numbers, but, as far as I can find in RESULTS, a caption has not been checked as pixels from the server's own ffmpeg and font. I have not read `render-edit.mjs`'s fontsize/y calculation for this proposal, and my earlier grep of the Dockerfile found no ffmpeg or font install, so **I do not know how the server gets either**. That is the first thing the job must find out; the proposal stands or falls on it.

**Files.** Test only to start: new `commons/test/cut-caption-fits-served.mjs`. Possible later change (only if the test goes red): `commons/lib/cut/wrap.mjs`, `edit.mjs` or `render-edit.mjs`. A red test comes back to Ash before any code change.

**The test.** Render an 80-character caption at top, middle and bottom positions with the server's ffmpeg (skip with a printed reason if no ffmpeg or font is present; a skip is not a pass). Grab a frame from each and assert there are no bright caption pixels in the outer 8% of the frame width, and that the caption box sits wholly inside the frame vertically. One mutant: widen the wrap limit, expect red; restore.

**What "live" would show.** On staging, a maker types 80 characters as a caption, exports, and the exported video's caption sits inside the frame at phone width, top, middle and bottom. Ash's visual yes is the last step, as for r64 + B.

**Not known / risks.** Font and ffmpeg availability on the server; whether the CI runner has them (otherwise the test only runs on staging); phone-width appearance is a human look, not a pixel test. If the server lacks a font, the finding is itself the result ("the render falls back to ffmpeg's default font"), and the next item is installing one, which touches the Dockerfile and goes through Setu.

**Ask of Ash.** Yes/no to this as the next item, or name another. I make no claim about it until a run exists.
