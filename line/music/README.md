# Music line
Five chairs: listen, story, pieces, scenes, film. A caller above them and a separate reviewer. `checks.mjs` decides what moves on, and it refuses a scene that holds a still picture.

**First film, Dec 27: "It's More or Less Than a Place" by Church Searcher, 1:54.** Geoffrey had turned down the first drafts: a cover with moving bars isn't a proper video. He was right, and `_shared/real-video.md` now says so. The film tells his own story of the character, with the figures and places taken from his two album covers.

Said plainly: Setu sat in all five chairs and called it. The film was made first and then put through the checks, all of which passed on the first try. No cheap agents yet. It waits for a reviewer. The scripts are in `trials/2026-12-27-more-or-less-than-a-place/`; they expect their paths and models set up by hand, so treat them as a worked example, not a tool.

Models used, all run locally at no cost: ISNet (cutting out, from rembg's releases), LaMa (filling in backgrounds), Real-ESRGAN general v3 (sharpening). Check each licence before this becomes a paid service.

`_tools/draft_clip.py` makes a placeholder, not a video.

## Before any video: study, then hook
Geoffrey, Dec 27: don't grab a track and throw shots at it. Study what worked for artists like this one, find the one hook, then plan.
1. `genres/<genre>/`: what other artists' takeoffs had in common, with a source for every song. Start with `genres/README.md`.
2. `node line/music/new-artist.mjs "Name" country <folder>` makes that artist's work folder with the genre's formula already in it.
3. `_tools/ears/` listens to every song, names the genre and brings the strongest few with the moment to use. Find moments in every song, let people choose blind, then go through `video-styles.md` (100 of them) for the winner.
4. Test small. The five chairs make the full video only for a hook that won.

Why the order changed: the first film was made for the song with the top score out of 109, and the artist calls it one of his weakest. More than half of that score rewarded repeating and a steady beat, so filler did well. Never choose a song by that score.

## Where it started
Aletheia-6's plan, asked for by Geoffrey on Dec 27: a sibling to `line/video` on the same engine. Chairs: catalogue and consent, measuring, choosing moments, creative plans, rendering three drafts, copy and schedule, checking. A caller and a separate reviewer sit in the booth. Their Amplify v0.1 prototype already renders drafts, so this folder doesn't rebuild that.

**What's here:** `_tools/find_moments.py` measures each song and suggests three places a clip could start. `trials/2026-12-27-the-ninja-twins/moments.json` is its first run: 38 songs, 132 minutes of music, 22 seconds on two CPU cores, no model, no network, no spend. It uses librosa (ISC licence).

`_tools/trim_ends.py` finds dead air at the end of songs and cuts it without re-encoding. `_tools/draft_clip.py` makes a 20-second draft from a song and its cover.

**Second run, Dec 27.** Geoffrey: the songs are our call, from any album, and testing the system matters most. So the first drafts come from three other albums. Amplify v0.1 (Aletheia-6) and `find_moments.py` were built separately. On each of the three songs, Amplify's top pick and a pick from `find_moments.py` landed within half a second of each other:
| Song | Amplify | find_moments |
|---|---|---|
| Its More Or Less Than A Place | 30 s | 30.05 s |
| Boom La Da Da | 16 s | 16.03 s |
| Sin | 64 s | 64.05 s |

Agreement means both found the same strong, repeating part. It doesn't mean people will like it. That needs ears, then real numbers.

**Mastering, first try.** Matchering 2.1.0 (GPL-3.0) with one of the artist's own louder songs as the guide: "Cordially Invited" went from -16.8 to -14.5 LUFS in 3 seconds, with its quiet-to-loud range unchanged. Loudness inside The Ninja Twins varies by 5.6 LU, so evening out an album is the useful job. Mixing needs the separate recorded parts, not a finished MP3.

**What it can't do:** it hears sound, not meaning. It doesn't know what a song is about. Tempo is a rough guess.

**The rule for this album.** The Ninja Twins is dedicated to Geoffrey's brothers, Robert "Bob-O" Cooper and Jacob "Jakey Boy" Cooper. So:
- Geoffrey chooses which songs and which moments. The scores are only a place to start listening.
- No agent writes about his brothers, or uses their names or faces to promote anything. If he wants that said, he says it.
- No hype copy.
- The release allows its songs in videos (`in_videos: true`). That isn't consent to advertise with them. He gives that for each song.
- Nothing is published by this line.

**Found on the way:** track 18, "Something to Grow In", is the same recording as track 8, "Parlayed" (match 1.0 over 100 seconds). Only the tags differ. Geoffrey had it taken off the album on Dec 27.
