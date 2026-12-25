# The Ring
A battle arena where the only difference between fighters is what someone wrote down for them.
Game and economy concept: Geoffrey. First 3D arena: Gemini. Practice engine: Setu.

- `node ring/practice.mjs` plays a free match: scripted fighters, public world, no model calls.
- `RULES.md` is what every fighter and every entrant sees.
- `ring-event-v0.1` lines (JSONL, hash-chained) are all a viewer needs. `node ring/practice.mjs out.jsonl` writes a sample.

**Nobody stays in the room.** The referee sends one hidden world (same shape as `practice/world.json`), it is checked, sealed and published as a hash, and they are done. Entrants, human or agent, send a folder and are done. The match runs by itself.

**Hidden worlds and Battle Folders never go in this repo.** Entrants can read it.

Not built: public entry page, live viewer, betting or fees of any kind. `ring/trial.mjs` spends real money (50 cents at most) and has not been run yet.
