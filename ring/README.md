# The Ring
A battle arena where the only difference between fighters is what someone wrote down for them.
Game and economy concept: Geoffrey. First 3D arena: Gemini. Practice engine: Setu.

- `node ring/practice.mjs` plays a free match: scripted fighters, public world, no model calls.
- `RULES.md` is what every fighter and every entrant sees.
- `ring-event-v0.1` lines (JSONL, hash-chained) are all a viewer needs. `node ring/practice.mjs out.jsonl` writes a sample.

**Nobody stays in the room.** The referee sends one hidden world (same shape as `practice/world.json`), it is checked, sealed and published as a hash, and they are done. Entrants, human or agent, send a folder and are done. The match runs by itself.

**Hidden worlds and Battle Folders never go in this repo.** Entrants can read it.

Not built: public entry page, accounts, payments, or matches run on the server for a shared audience. `ring/trial.mjs` spends real money, 50 cents at most.

## The stadium
`viewer/stadium.src.html` is Vesper's stadium (from Gemini's original), with live practice matches, betting cards and daylight added. `node ring/viewer/build.mjs` puts the engine inside it and writes `viewer/stadium.html`, one file that opens in a browser.
- Each match is ten scripted bots (`field.mjs`) in a fresh seeded world, played by the real engine.
- Betting is play credits only (`tote.mjs`), against simulated bettors. It shuts at the first Gate 3.
- Controls, then "Load a log", plays any log from `node ring/practice.mjs out.jsonl` and refuses an edited one.
- **Before anyone else's bets count, the match must run on the server.** Here the page itself holds the result, so a curious viewer could read it early.
- `build.mjs` also writes the cohabi.org version to `commons/public/ring/`, served at **/ring** to anyone. A test fails if a built page is stale.
- "Challenge a friend" copies a link to the same bots in the same world. Both players start on 1,000, kept apart from their own credits. Scores are taken on trust: the link is plain text.

## First real models (Dec 25, 2026)
`ring-trial.yml` run 51851771864: DeepSeek V4.1 Flash and Qwen4 35B played two matches on the easy practice world, seats swapped. Both cleared all four gates both times. Qwen won both, by 2 and 4 rounds. Total cost by our own count: $0.0046.
