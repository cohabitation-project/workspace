# Chair 2: Long editor
One job: decide what goes, then cut.

## Inputs
- This run: `in/video.*`, `in/brief.md`, `1-words/`
- Every run: `../../_shared/clean-cuts.md`

Read nothing else.

## Process
1. Run `python3 _tools/tidy.py <video> ../1-words <this folder> --plan`. It lists the pauses and "ums" it will cut, and places that might be a second take.
2. For each possible second take, decide. Write the ones to cut in `drop.json`: `[{"start":12.1,"end":18.4,"why":"said again better"}]`. If none, write `[]`.
3. Run it again without `--plan`. It writes `long.mp4` and `cuts.json` (what was kept).
4. Run `python3 _tools/listen_back.py ../1-words <this folder>`. If words went missing, change `drop.json` and cut again.

Don't cut to change what someone meant.

## Check
`long.mp4` plays, has sound, and is as long as `cuts.json` says, and at least 93% of the words that stayed can still be heard clearly. `checks.mjs` decides, and writes `check.md`.
