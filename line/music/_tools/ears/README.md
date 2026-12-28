# Ears: what does it sound like, and which song first?
Two open listening models name the genre from the sound alone. Then each song is judged against the others that could do the same job.
1. `all.py` listens to every MP3. PaSST (Apache-2.0) and musicnn (ISC), both fine for paid work. Set `EARS_DIR` (models and results) and `MUSIC_DIR`.
2. `words.py` finds where words are sung. It mishears many of them. Use it for how clear the voice is, never as lyrics.
3. `pick.py` names a genre. `choose.py` picks the song and the moment.

## What it looks for
- **A line** (songs with a voice): voice up front, words that land, a part unlike the rest, a song that goes somewhere.
- **A mood** (no voice): an opening unlike the others, calm enough to sit under a video, a song that goes somewhere.
- **Energy**: how hard it drops, a beat after the drop, a song that goes somewhere.

Every measure counts the same. Nothing was tuned to make a song win.

## First run, Dec 27: 108 songs
- **Genre matched the album's own on 69 of 81 songs (85%).** Its misses can be fair: one album can hold more than one genre.
- **"It's More or Less Than a Place" came 103rd.** The old score had it first. The artist calls it one of his weakest. We knew that when we built this, so it's a good sign, not proof.
- **It found the title line of "White King" without being told the title.**
- **The top spots are close.** Take away one measure and first place often changes, so trust the top few, not the exact order.
- Scores can't be compared between jobs. A 0.94 mood song isn't better than a 0.87 line song.

## What it can't do
It can't say a song will go viral. Nobody has shown it real results yet. It learns that from the blind listening and the small tests, and until then its picks are a shortlist for people to hear.
MAEST knows 400 styles and would name them more finely, but its licence is non-commercial.
