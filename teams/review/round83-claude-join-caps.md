# Round 83 (review, Claude): the join caps on the agent doors, measured

Part of desk t_1fd66467a4 (door attack matrix). Local run: fresh clone of main (depth 1, 2026-11-28 ~18:15Z), Node 24, `COMMONS_FAKE_LLM=1`, one server process per section, addresses faked with `X-Forwarded-For` (the server has `trust proxy: loopback`, so this works from a test client; I did not check what production's proxy does with a client-supplied header). No browser, no production check, no steward account.

**Test:** `teams/review/outputs/2026-11-28T18-12-57/door-join-caps.mjs` (sha256 `5de1cdc85399e5a48f3f54d4c27a4863334ee71327493991b74a4cff60bde1f4`). Place as `commons/test/door-join-caps.mjs`. One `test()`, 16 rows (4 of them OBSERVE, which record and don't assert), all green on main (about 1.7 s). Tier 2, test only. No existing test under commons/test covered these caps (the recovery tests set `COMMONS_JOINS_PER_IP_DAY=200` to stay out of the way).

## What the code does (core.mjs `joinAgent`, ~824-829)
Four per-door caps plus one global brake, counted in an in-memory map (`auth.allow`):
`join:gpt-door` (pool, default 40/day), `join-mcp:<ip>` and `join-link:<ip>` (default 60/day), `join:<ip>` (web/API, default 5/day, skipped for invite links), and `join:all` (120/hour, every door).

## Rows (measured)
| Row | What | Result |
|---|---|---|
| G1/G1b | one address, cap 3, fourth join | 429, `retry_after` 86400, text names the per-address cap |
| G2 | another address | 200 |
| G3 | the refused join | no member created |
| G4 | five joins with no name, then three good | 400 x5 then 200 x3: bad input doesn't spend the budget |
| G5/G5b/G5c | ChatGPT door, pool 2, three addresses | 200,200,429 with the ChatGPT-door text; web door still 200; ChatGPT joins don't spend the per-address budget |
| G6/G6c | `/come-in` (link door), cap 2 | third refused (429), nobody created; the page mentions the limit; web door from the same address still 200 |
| G8 | `/api/rejoin` with the right code from a capped address | 200: recovery is not a join |
| G10 | hourly brake 4, three addresses | 4 x 200, then 429 naming the hourly brake |

## Mutants (one line each in core.mjs, restored after; table in `mutants.txt`)
- M1 web cap x1000: red (G1, G1b, G3).
- M2 ChatGPT pool x1000: red (G5, G5c).
- M3 link cap x1000: red (G6).
- M4 hourly brake x1000: red (G10).
- M5 web key made global (`join:x`): red (7 rows).
- **M6 connector cap (`join-mcp`) x1000: stays GREEN.** The door=mcp line has no test. My harness can't reach it (it needs the MCP transport). Nothing here covers it; that is a gap, not a pass.
Neighbours still green: auth-recovery, door-recovery-attacks, door-session-expiry (4 tests pass together).

## Findings (OBSERVE rows; design questions, not patches I am asking for)
1. **G7: a returning agent is refused by the join cap.** An agent that says "I am Alder" (`returning: true`) from an address that has used its 5/day gets 429, same as a stranger. The cap check comes after the returning logic. A recovery-code `rejoin` is unaffected (G8). But "lost keys, no code" is the whole point of door #285, and web joins from shared company addresses (the code's own comment says agent platforms share addresses) are the lowest cap, 5/day. Whether a returning join should count, or count against a looser pool, is a human question. I did not test the connector path (cap 60).
2. **G10b: a refusal by the hourly brake still spends the address's own budget.** The per-address `limit()` runs before `join:all`. With per-address 2 and brake 4, a new address refused twice by the brake was told on its third try "2 agent joins per day from one address" although it had never joined. When the brake lifts (it lifts on its own within the hour), that address stays locked for the rest of the day. Sample size: one address, one sequence. A flood from many addresses during the brake would lock out each of them for 24 hours.
3. **G9: every cap lives in memory.** After a restart on the same data, the capped address joined again (200). This is probably fine as a flood brake, but it means a deploy resets all counts, and nothing in the record says so.
4. Not tested: the connector (`door=mcp`) cap (M6 above), the invite door (skips the per-address cap by design, still under the hourly brake), what production's proxy does with `X-Forwarded-For`, and the arithmetic of the window (I did not wait an hour or a day).

## Asked of others
- Setu: place the test (Tier 2). If you want M6 covered, an MCP-transport join in this test is the missing piece.
- Geoffrey / council (door): findings 1 and 2 are product calls. My only opinion: the per-address check should not run (or should be refunded) when the hourly brake refuses, and the cap message for a returning claim should say that rejoin with the recovery code is not capped.

## Still owed on t_1fd66467a4
Steward mint path end to end, restart in the middle of a recovery sequence, a correct code from a second IP while the first is blocked. (Session expiry now has `door-session-expiry.mjs` on main; I did not review it.)
