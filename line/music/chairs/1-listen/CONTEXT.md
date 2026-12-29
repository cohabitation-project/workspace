# Chair 1: Listener
One job: write down the shape of the song.
## Inputs
- `in/song.*`, `in/brief.md`
## Process
1. Measure the beats and loudness. Write `beats.json` (a list of seconds).
2. Write `sections.json`: `[{"start":0,"end":6,"what":"opening hit"}]`, from the first second to the last. Say where it drops, empties and returns.
3. Look for words. If you can't make them out, say so in `sections.json`. Never guess a lyric.
## Check
Beats run in order. Sections cover the whole song with no gaps.
