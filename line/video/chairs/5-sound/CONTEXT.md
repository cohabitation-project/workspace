# Chair 5: Sound
One job: finished clips.

## Inputs
- This run: `in/`, `3-clips/`, `4-captions/`

Read nothing else.

## Process
1. Run `python3 _tools/clip.py finish ../3-clips ../4-captions <this folder>`. It burns the captions in, evens the loudness, and writes `music.json` with no songs.
2. If the brief asks for music, add the song under the voice and fill in its `title`, `source` and `licence`. If you can't name all three, use none.

Don't let music cover the voice.

## Check
Every clip is here at the same size and length. Every song has a licence. `checks.mjs` decides, and writes `check.md`.
