# Chair 3: Clipper
One job: turn each moment into an upright clip.

## Inputs
- This run: `in/video.*`, `1-words/`
- Every run: `../../_shared/good-moments.md`
- Every run: `../../_shared/clean-cuts.md`

Read nothing else.

## Process
1. Trim each moment to where a sentence starts and ends. Write `clips.json`: `[{"file":"clip-1.mp4","start":61,"end":92,"focus_x":0.5}]`. `focus_x` is where the speaker sits, from 0 (left) to 1 (right).
2. Run `python3 _tools/clip.py cut <video> <this folder>`.

Don't use a part that isn't in `moments.json`.

## Check
At least 3 clips, 1080 by 1920, 12 to 60 seconds, with sound. `checks.mjs` decides, and writes `check.md`.
