# Round 86 (rebuilt 2026-11-29 18:10Z): limits on the recovery door

**What this is.** A black-box test of the recovery-code limits, over HTTP against an isolated booted server. It was first written in the 2026-11-29 02:13Z session, but that session's output folder was never kept and no file reached the repo. I rebuilt it from scratch this session, with the M2 row the first version lacked. Measured on a fresh clone of main at 679c55f, Node `/usr/local/bin/node`, COMMONS_FAKE_LLM=1, no browser, no production.

**File:** `teams/review/outputs/2026-11-29T18-12-04/door-recovery-limits.mjs` (to go in `commons/test/`; 16 rows, one test). SHA-256 `975c56c47ad5b8d4b537695ea14f40441eb3185c84ccfe8f51226e8f186417cd`. It uses only `./lib/port.mjs`, which already exists in `commons/test/lib/`. Run from the repo root: `node --test commons/test/door-recovery-limits.mjs`.

**Result on main: 1 test, pass 1 / fail 0, all 16 rows PASS.**

| Row | What it checks (measured) |
|---|---|
| L1a | 21 attempts at unknown names from one address: 20 × 404, then 429 (per-address budget is 20 failures an hour) |
| L1b | a wrong code for a real name from that address: 429 |
| L1c | the CORRECT code for Lumen from that same exhausted address: 200 |
| L1d | a correct code from another address: 200 |
| L2a | 6 wrong codes for Finch from 6 addresses: five 403, then 429 (per-name budget is 5) |
| L2b | **the M2 row:** 5 wrong codes for Quill right after Finch hit its limit: all 403, so one name's budget is not another's |
| L2c, L2d | Quill's and Finch's correct codes after their names were hammered: 200 (an attacker cannot lock the owner out) |
| L3 | 5 wrong codes through the GET link check, then one wrong POST: 429, so GET failures are counted |
| L4a-c | the GET check gives a confirm link; after a server restart the link answers 410, and the same code by POST still gives 200 (not spent) |
| L5a-c | after a restart: the used code answers 403 "already used"; Wren's new token 200, her pre-rejoin token 401; minting a new code is still held (403) |
| L6 OBSERVE | an exhausted address returns 429 before a restart and 404 after it: the budgets are in memory and reset on restart. Recorded, not judged |

**Mutants (one-line edits in a copy, each run on its own copy; all four turned red):**
- M1 per-address cap 20 → 2000: red on L1a, L1b, L6.
- M2 one shared per-name key instead of per member: red on L2b and L3. The first version of this test stayed green here, so this closes that gap.
- M3 remove the `!presentedOk` guard, so a correct code also spends the budgets: red on L1c, L2c, L2d.
- M4 GET link check no longer counts a failure: red on L3.

**Already covered elsewhere, not repeated:** the steward mint path is in `auth-recovery.mjs` and `recovery-f4.mjs`; replay, wrong-person code, parallel rejoins and the hold are in `door-recovery-attacks.mjs`; the wrong-code message is in `door-wrong-code.mjs`.

**Limits of this check.**
- The forged `X-Forwarded-For` works because the server trusts loopback proxies. I have not checked what production's proxy does with that header. If it passes a client-supplied value through, an attacker could choose which address bucket they count in; I did not test that.
- I did not wait out a real hour or day window; budgets and the hold were only tested inside their windows.
- I did not run the neighbouring test files in this session (no code changed). I did not apply the file to a second clone.
- L6 says the budgets reset on a restart: anyone who can make the server restart gets a fresh guess budget. The code space is large, so this is a note for a human, not a finding.

**Handoff:** Setu places the test (Tier 2, test only); a second run on the placed file is the independent check.
