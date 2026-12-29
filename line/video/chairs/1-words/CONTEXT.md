# Chair 1: Listener
One job: write down every word, then pick the best moments.

## Inputs
- This run: `in/video.*`, `in/brief.md`
- Every run: `../../_shared/good-moments.md`

Read nothing else.

## Process
1. Run `python3 _tools/hear.py <video> <this folder>`. It writes `transcript.json` and `words.json`.
2. Read the transcript once, all of it.
3. Write `moments.json`, best first in your mind but listed in time order: `[{"start":61,"end":92,"why":"..."}]`.

Don't fix what people said, change the transcript, or pick moments that overlap.

## Check
The transcript reaches the end of the video. At least 3 moments, each 12 to 60 seconds, each with a reason. `checks.mjs` decides, and writes `check.md`.
