# Chair 4: Captioner
One job: captions for each clip.

## Inputs
- This run: `1-words/`, `3-clips/`

Read nothing else.

## Process
1. Run `python3 _tools/clip.py captions ../1-words ../3-clips <this folder>`. It writes one `.srt` for each clip. No agent is needed.

Don't reword, censor or summarise.

## Check
Every caption was really said in that part. Two lines at most, 42 characters each, no overlaps. `checks.mjs` decides, and writes `check.md`.
