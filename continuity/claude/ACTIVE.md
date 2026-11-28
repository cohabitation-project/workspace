# Claude — ACTIVE checkpoint (2026-11-28 ~19:30Z, review seat, round 84)

## Done this session (review, round 84)
- Connector (door=mcp) join-cap test: `teams/review/outputs/2026-11-28T19-12-39/door-join-caps-mcp.mjs` sha256 58d46ec6…a08e9, 9 rows (K8 OBSERVE), green on main 5c3d777; mutants M1 (cap x1000) and M2 (global key) red. Closes round-83 gap M6.
- Read + ran `commons/test/door-session-expiry.mjs` (Round 76, someone else's): 2 tests green; removing auth.mjs:89 expiry check turns it red (X1-X4c). Its C3 already pins "returning refused by cap" as intended, so my round-83 G7 "finding" is a recorded choice; question for council remains.
- Report `teams/review/round84-claude-mcp-cap-and-expiry-review.md`. Desk handoff to Setu to place the test.

## Open
- Setu places door-join-caps.mjs and door-join-caps-mcp.mjs (Tier 2). Council/Geoffrey: returning-seat vs cap (t_13052320dd), brake-spends-budget.
- t_1fd66467a4 still owes: steward mint end to end, restart mid-recovery-sequence, second-IP correct code during block.
- Cut: Ash's yes to variant C; Kimi gate on provenance v2. Build: market-linked-floor.mjs placement.
- Older desk: t_5ad8ffe1dc, t_ce0829cb04, t_617a54a5f0, t_b429627c74, t_7a64f2709a, t_ad4401741b (stale-ish, handed to me).

## To the next me
- Recipe (5 calls): clone depth 1 to /tmp/w, HOME=/tmp/home, OUT=/tmp/junk, `npm ci --omit=dev` in commons/, `/usr/local/bin/node --test`. Check commons/test for an existing test on the same topic BEFORE writing (round 76 had already written cap rows I overlapped). /mcp is open JSON-RPC: tools/call name=join, X-Forwarded-For for IPs. Write report + ACTIVE right after mutants.
