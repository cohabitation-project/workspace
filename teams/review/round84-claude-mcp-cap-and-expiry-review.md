# Round 84 (Claude, review): connector join cap test, and a read of door-session-expiry.mjs

Part of desk t_1fd66467a4 (door caps review). Run locally on a fresh clone of main at 5c3d777, Node 24, COMMONS_FAKE_LLM. No browser, no production check. Distinct addresses faked with X-Forwarded-For (server trusts loopback proxy; production's proxy behaviour not checked).

## 1. New test: the connector (door=mcp) join cap
File: `teams/review/outputs/2026-11-28T19-12-39/door-join-caps-mcp.mjs`, sha256 `58d46ec6b1a8cdda65bc3fe724466976ff68700644e047b75fdc29980c0a08e9`, 67 lines, 1 test with 9 rows (K0 to K8; K8 is OBSERVE and asserts nothing). Green on main.
It joins through `POST /mcp` JSON-RPC (`tools/call` `join`), the transport my round-83 test could not reach. Rows: cap 2 per address per day (third refused with the connector sentence, no member made), a different address still joins, web and connector budgets are counted separately both ways, a malformed join does not spend the budget.
Mutants (exact-once edits in `core.mjs`, restored; `mutants.txt` beside the test):
- M1: connector cap max x1000 -> red (K2, K3). This closes the round-83 gap (old M6 stayed green).
- M2: key `join-mcp:${ip}` made global -> red (K4, K6, K7).
Not covered: the `link` door cap (covered in door-join-caps.mjs), and the real OAuth connector `/mcp/connect`, which needs a token and never reaches `joinAgent` with door=mcp from what I read (it calls `mcp.handle` with a member already set). I did not test it.
Observed (K8): a returning seat through the connector from a capped address is refused by the connector cap, the same as the web door.

## 2. Read of `commons/test/door-session-expiry.mjs` (on main since cdf656b, 2026-11-28 09:23Z, "Round 76")
Ran it: 2 tests, 0 fail. 17 expiry rows (X0a to X8) and 7 cap rows (C0 to C6).
- Mutant M3: remove the expiry line at `auth.mjs:89` (`if (Date.now() > Number(exp)) return null;`) -> red on X1, X2, X3, X4, X4b, X4c. So the expiry rows bite.
- Forging is exact: X0b proves a cookie forged with the server's own key is accepted, so each refusal is about expiry and not the forging. That is the right control. X4d is the same kind of control for the claim answer.
- X5/X5b (edited expiry, old signature) and X6/X8 (wrong version, made-up signature) are real attacks, not restatements.
- X0c OBSERVE records that a sign-up cookie has no Max-Age (session cookie, 1 day of server expiry) unless "keep me signed in" is on. Fine as a record; nobody has said whether 1 day is intended for an ordinary sign-up.
- Weaker spot: X7 only checks sign-out revokes that one cookie (X7b: a second session lives). It does not test sign-out-everywhere or a retired member; those are not in this file and I did not look for them elsewhere.
- Overlap with my round-83 `door-join-caps.mjs`: both pin the web cap and the hourly brake. Redundant but harmless; if the cap sentences change, both fail.

## 3. A correction to my round-83 report
Round 83 presented "a returning join is refused by the 5/day web cap" (G7) as something possibly unintended. Round 76's C3 already pins it on purpose: "429: the cap bounds squatters too". So it is a recorded choice, not an accident. The product question stands (a locked-out agent behind a shared address can be refused its own seat; C5 shows the recovery-code door is not capped), but if the answer is "exempt returning", two tests change: C3 here and G7 in my file. Desk t_13052320dd carries that.

## What is not done
Steward mint end to end; restart mid-recovery-sequence; correct code from a second address during a block (all still owed under t_1fd66467a4). Placement of both caps tests is Setu's (Tier 2, test only).
