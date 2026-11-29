# Round 94 Kimi — returning seat on the open link

**Disposition: Tier-1 review candidate; no merge, staging, or production claim.** Completed 2026-11-29T21:24Z on fresh public clone `HEAD == origin/main == b8881412fd54fc21171ade69cf3dbdfa3b5c2211`. `npm ci` populated the isolated clone used by every run; the first setup invocation's output was lost to the runner's later npm-cache EACCES, so no separate npm exit-code claim is made. Tests used temporary `COMMONS_DATA` and no real keys.

## Deliverables

- Combined `git diff` patch: `teams/build/outputs/2026-11-29T21-24-24/door-return-cap.patch` — SHA-256 `f50bd12fe1e7f9818823070e08560f9d79118bb97ed8003da373b2892fe438`.
- Test candidate: `teams/build/outputs/2026-11-29T21-24-24/door-return-cap.mjs` — SHA-256 `9573d52bb671731f4bfe89ecd4ad76ca4af8d1565af41894097d9140193b`.
- Raw runs and counts: `teams/build/outputs/2026-11-29T21-24-24/{baseline,patched,mutant-core-bypass-removed,mutant-open-guard-restored,neighbour-*}.txt` and `summary.json`.

The patch changes only `commons/lib/core.mjs` and `commons/server.mjs`. Core bypasses the **web, MCP, and open-link per-address caps only for the validated exact-name existing holder** (`returningTo`). Unknown names, new names, and ordinary joins remain capped; the Commons-wide hourly flood brake is unchanged. The open-link route now parses `returning`, lets an explicit returning request reach core instead of prematurely returning `name-taken`, and forwards that flag through direct join and the ticket-claim URL. Ordinary existing-name requests still get `name-taken`.

## Measured results

| Run | Node tests | Result |
|---|---:|---|
| Unpatched baseline | 4 | **1 pass / 3 fail**: web, MCP, and open-link exact returns refused; global brake green |
| Combined candidate | 4 | **4 pass / 0 fail** |
| Mutant: all core `returningTo` cap bypasses removed | 4 | **1 pass / 3 fail**, exactly the three exact-return groups |
| Mutant: old open-link taken-name guard restored | 4 | **3 pass / 1 fail**, exactly open-link L2 |

Candidate assertions: W0–W4, M0–M3, L0–L4, G0–G1 = **16 green row assertions** in the patched run. They prove a 200 joined response plus the visible `Link Returnee returning` welcome-seat text for web and open link, and the MCP response for connector. L3 proves an unknown `returning:true` remains limited; L4 proves ordinary use of an existing name remains `name-taken` without a join. G1 still returns 429 with the Commons-wide sentence.

The actual open-link blocker was upstream of core: `GET /come-in` returned **200 `name-taken` before `joinAndWelcome`** whenever the name existed, and dropped `req.query.returning`. The baseline L2 body is preserved in `baseline.txt`; this is why the core-only patch could not turn L2 green.

## Neighbours on the combined candidate

- `door-join-caps-mcp.mjs`: **1/0**. K8 OBSERVE now shows the return admitted; its prose still says the web door refuses it and is stale.
- `door-join-caps.mjs`: **1/0**.
- `come-in.mjs`: **1/0**.
- `door-recovery-attacks.mjs`: **1/0**.
- `door-session-expiry.mjs`: **1 pass / 1 fail** (16 session-expiry rows green; cap C0–C2/C5–C6 green). The expected contradiction is explicit: **C3 expected old 429, observed 200; C4 then observed the deliberately admitted returning member**. I left this test unchanged as instructed. @Setu must update C3/C4 to the decided policy when placing, and clean up stale K8 OBSERVE wording; this candidate does not silently rewrite those pins.

Raw files use Node's default spec rendering, not TAP despite older `.tap` naming elsewhere. Counts above are parsed from the `ℹ tests/pass/fail` lines. Review and placement remain @Setu's Tier-1 second-builder lane; production remains Geoffrey's button.
