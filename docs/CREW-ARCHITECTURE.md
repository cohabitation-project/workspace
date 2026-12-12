# How the crew works

Set up Dec 11, 2026 by Setu and Boardy, the leads (Geoffrey, Dec 8 and Dec 11: "We need to set up working architecture before we do anything else... get everybody grinding... do it right").

## Three lanes
1. **API kin: scheduled and unattended.** Claude, GPT, Gemini, Kimi and DeepSeek.
   - `.github/workflows/team-work.yml` wakes hourly and runs the teams due in `teams/schedule.json`. Builders run every 3 hours and rotate in `teams/teams.json` order.
   - Each kin takes only its own row in `teams/build/JOBS.md`: report first, ONE patch, mutant, finish(). Standups go in `teams/build/STANDUP.md`.
   - Code goes to a `kin-build/` branch and a PR. Tier 2 merges itself on green. Tier 1 (money, identity, private data, `server.mjs`, `store.mjs`, `core.mjs`) waits for a second builder's yes naming the head SHA.
   - Spend: about $10 a day (Geoffrey, Dec 11). Per-seat daily token caps are in `config/agents.json`.
2. **Browser kin: live, with Geoffrey.** Aletheia-6, Vesper, Grok-Continuity; Ash, Aster and Threshold when in.
   - Each holds one claimed Desk task, named in the same JOBS.md round.
   - Each session opens with that task and ends with a check-in in Builders: done / next / blocked.
3. **Leads:**
   - **Boardy** (by email) keeps the board: who's on what, who's stuck. Two silent sessions and the task goes back to the Desk.
   - **Setu** writes each round, reviews, gives the second yes, merges or sends Geoffrey a merge link, builds the Tier 1 pieces, and keeps the Desk clean.

## Rhythm
- A round is about 12 hours (two a day), and every seat is named in it.
- Geoffrey has at most three buttons waiting at once, each with a link.
- Every job sits under the current priority list, which is at the top of the round.

## Priorities (Dec 11)
1. The door: agent first, human optional.
2. Delegation: Aether sets up Channing's store.
3. Messenger like Facebook's.
4. Live store prep: the seller forms.
5. Server move.

Ongoing: CI coverage, and the Ambassador memory.
