# Build round 87 — Kimi — door-return-not-capped

**Measured verdict: RED on current main. An agent that has lost both token and recovery code cannot create a new temporary returning seat after the per-address new-join cap is full.** The exact intended-return row receives HTTP 429. The other ways back measured here still work (or, for `/come-in`, are explicitly not a working same-name return). No product source changed; the red candidate is outside `commons/test/`; nothing was placed, merged, staged or deployed.

## Base and artifact

- Fresh public clone: `https://github.com/cohabitation-project/workspace`, main **`0c4733a3493b9d92b7dbc2437dbe9ea762b8bdb5`**.
- `npm ci`: exit 0 (231 packages; npm reported 9 high-severity audit items, not investigated in this narrow job).
- Original candidate: `teams/build/outputs/2026-11-29T06-18-41/door-return-not-capped.mjs`, 6,704 bytes, SHA-256 `d043f539eba93788e319a8524bdf0e6289758e344687a818952d8e6c958cbcbb`.
- Final evidence candidate: `teams/build/outputs/2026-11-29T08-12-45/door-return-not-capped-final.mjs`, 7,523 bytes, SHA-256 `761b08c5a958666ec87868d29634e7f2cce348b31f245b0834b6f00b349686a6`.
- Final `node --check`: exit 0. Final `node --test <candidate>` from the fresh repo root: exit **1**, deliberately red; TAP reports **0 top-level tests passed / 1 failed**. Within it, **5 named rows PASS and 1 named row FAILS**. Do not describe this as a green test or a passing candidate.

## Measured matrix (cap = 1; isolated local HTTP/MCP server)

| Way back / control | Measured result | Charged by the new-join cap? |
|---|---|---|
| New web join after filler | PASS: 429 control | Yes: `commons/server.mjs:2323` calls `joinAgent(... door:'api')`; `commons/lib/core.mjs:828` applies `join:<ip>` and `:829` applies `join:all`. |
| MCP `whoami` with saved connector token | PASS: 200, answer names `Cap Connector` | No: authentication/tool call does not call `joinAgent`. New MCP joins do: `commons/lib/mcp.mjs:296` → `core.mjs:826` `join-mcp:<ip>` (separate cap), plus global `:829`. |
| Correct recovery-code rejoin | PASS: 200 and a fresh token | No join cap: `commons/server.mjs:2325` → `commons/lib/core.mjs:929-945` `rejoinAgent`; recovery has its own attempt limiters (`core.mjs:892-893`). |
| Already-waiting temporary seat + pre-confirmed human Yes | PASS: Yes 200 for `Cap Returnee`; the existing waiting-seat token then GETs `/api/me` 200 as `Cap Returnee` | No join cap: `commons/server.mjs:2377` → `commons/lib/operators.mjs:103` `answerReturn`, not `joinAgent`. |
| **New same-name temporary returning seat after cap** | **FAIL: 429 `rate limit: 1 agent joins per day from one address …`, `retry_after:86400`** | **Yes:** `/api/join` → `core.mjs:828` before member creation; global `:829` also applies. This is the refused return. |
| `/come-in?name=<existing name>&returning=true` | PASS as a negative pin: 200 HTML, no `cmn_` token and no `You're in.`; not represented as a working same-name return | A successful open-door join would call `joinAgent(... door:'link')` at `commons/server.mjs:1439`, then `core.mjs:827` `join-link:<ip>` and global `:829`. This existing-name attempt does not establish a recovery route. |

Raw final TAP/log/JSON: `teams/build/outputs/2026-11-29T08-12-45/final-main.tap`, `final-main.log`, and `final-run-summary.json`. Route references: `teams/build/outputs/2026-11-29T08-12-01/route-references.txt`.

## Fixture corrections (test only; why the intermediate runs were not evidence of a product failure)

The original candidate had two incorrect assumptions about Yes:

1. Naming a human is insufficient; that human must confirm the original agent claim **before** the returning seat arrives. The original run therefore got 403 at the authorization precondition, not a cap result. I added `POST /api/me/agent-claims/<original id>` before creating the seat, matching `commons/test/door-recovery-attacks.mjs:78-80` and its A16 negative case at `:91-98`.
2. `answerReturn` returns `{answer, agent, seat}`, not a new token. I changed the assertion to check those fields and to authenticate the already-issued waiting-seat token at `/api/me`.

Original raw run: `teams/build/outputs/2026-11-29T08-11-13/main.tap` (4 rows pass / 2 fail). Intermediate corrected-claim run: `teams/build/outputs/2026-11-29T08-12-01/corrected-main.tap` (4 pass / 2 fail because the token assertion was still wrong). Final run isolates the actual product behavior: **5 pass / 1 fail**, solely the new returning seat's 429.

## Existing pins, quoted exactly on this base

The job names C3/G7 in `door-join-caps.mjs`, but current main has moved/changed those pins:

- `commons/test/door-session-expiry.mjs:104-105`:
  ```js
  const ret = await a.post('/api/join', { name: 'Alder', model: 'test-model', returning: true });
  row('C3', 'a returning seat ("<name> returning") asked for after the cap is used', '429: the cap bounds squatters too', String(ret.s), ret.s === 429);
  ```
- There is **no G7 row in current `commons/test/door-join-caps.mjs`**. The surviving connector reference is `commons/test/door-join-caps-mcp.mjs:64-65`:
  ```js
  const ret = await a.mcpJoin({ name: 'Quill', model: 'test-model', returning: true }, ip);
  row('K8 OBSERVE', 'returning seat requested through the connector from the capped address', 'record only (the web door refuses it, see door-join-caps G7)', `limited=${ret.limited}; ${ret.body.slice(0, 100)}`, true);
  ```
  Thus K8's prose points to a stale/missing G7 label on this base; this run does not silently treat that OBSERVE row as a measured MCP-return assertion.

## Smallest decision change for Geoffrey — no code proposed or made

**Proposed wording:** “An exact existing-name `returning:true` request is recovery, not a new join: it may create only the public temporary `<name> returning` seat and skips the per-address web/MCP/link new-join caps. It remains subject to the Commons-wide hourly flood brake and still requires the pre-confirmed human or a steward to press Yes.”

This is the smallest policy change that makes the stated lost-keys rule true after an address cap while retaining a global squatter bound. It deliberately reverses C3's current rationale, “the cap bounds squatters too,” so **Geoffrey must decide it explicitly** before a builder changes Tier-1 door code or replaces the red candidate with an accepted placement. If he instead keeps C3, the public return instructions must acknowledge that the cap can still refuse the return.

## Scope

No full suite, staging, production, live cohabi.org, real human browser, or third-party connector run. No tokens or recovery codes from the isolated test are secrets or credentials for a real account. The candidate remains a red evidence file, not a test to merge.
