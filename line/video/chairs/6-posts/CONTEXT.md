# Chair 6: Writer
One job: words to go with each clip.

## Inputs
- This run: `in/brief.md`, `1-words/transcript.json`, `5-sound/`
- Every run: `../../_shared/voice.md`

Read nothing else.

## Process
1. Write `posts.json`: `[{"file":"clip-1.mp4","site":"tiktok","text":"..."}]`. YouTube posts also need a `title`.
2. Stay inside each site's limit in `line.json`.

Don't claim anything the video doesn't say.

## Check
Every finished clip has a post, inside the limits. `checks.mjs` decides, and writes `check.md`.
