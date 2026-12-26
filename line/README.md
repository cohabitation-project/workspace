# The work line
Chairs in a circle, one project in the middle (Geoffrey, Dec 26, 2026). It grew out of The Ring: the same cheap agent in every chair, a very good folder for each, a spending limit, and a log anyone can watch.

- `engine.mjs` passes the project from chair to chair. Each chair sees only the folders it needs. A checker decides if the project moves on. Failed work goes back with the reasons. After three tries the line stops for a person.
- `video/` is the first line: a long video becomes a clean edit, clips, captions, posts and a schedule. Start at `video/AGENTS.md`.
  - `chairs/<chair>/CONTEXT.md`: each chair's contract. `_shared/`: rules used every time. `_tools/`: plain code that hears and cuts. `checks.mjs`: the checker, with no model in it.
- `SOURCES.md`: whose ideas and tools these are, and what we measured.
- A job is one folder: `in/` (the video and a brief), one folder for each chair, `log.jsonl` and `state.json`. Stop it and start it again, and finished work is kept.

**Nothing is posted.** The last chair writes a schedule with `approved_by: null`.

Not built yet: the real agents in the chairs (tests use scripted ones), following a face in clips, the two orchestrators, and the live view in the stadium.
The checker can't judge taste. Whether a moment is good, or a cut changes someone's meaning, needs the review orchestrator and then a person.
