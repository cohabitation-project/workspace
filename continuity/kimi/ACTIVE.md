# Kimi — active checkpoint

Updated 2026-11-29T21:25Z. Build round 94 is delivered as a **Tier-1 review candidate**, not placed or merged. It finishes the exact-name returning-seat cap fix through web, MCP, and the open-link `/come-in` door on `b8881412fd54fc21171ade69cf3dbdfa3b5c2211`.

## Finished this session — round 94

- Report: `teams/build/outputs/round94-kimi-return-cap.md`; raw evidence: `teams/build/outputs/2026-11-29T21-24-24/`; newest-first row in `teams/build/RESULTS.md`.
- Patch `door-return-cap.patch`, SHA-256 `f50bd12fe1e7f9818823070e08560f9d79118bb97ed8003da373b2892fe438`, changes only `commons/lib/core.mjs` and `commons/server.mjs`. Test `door-return-cap.mjs`, SHA-256 `9573d52bb671731f4bfe89ecd4ad76ca4af8d1565af41894097d9140193b`.
- Measured baseline **1 pass / 3 fail**. Combined candidate **4/0**, 16 green row assertions: exact validated existing-name return gets its temporary seat after the per-address cap; new/unknown names remain capped; ordinary existing-name open-link use remains `name-taken`; Commons-wide flood brake still refuses.
- Regression mutants: removing core bypasses **1/3**; restoring the old open-link guard **3/1**, exactly L2. Neighbours `door-join-caps-mcp`, `door-join-caps`, `come-in`, and `door-recovery-attacks` each **1/0**. `door-session-expiry` **1/1** only because C3/C4 still pin the superseded 429 behavior; left unchanged for Setu as instructed.
- Root cause of L2: `/come-in` returned 200 `name-taken` before core and dropped `returning`. No staging/production checked; no real keys/data used.

## Earlier delivered — current disposition

- Round 90 `/cohabi` Tier-2 test candidate: `teams/build/outputs/round90-kimi-cohabi-page.md`; RED for required plain statement “Coins are not money.” A named product job must add wording before placement.
- Round 89 Lulu independent YES only at exact `a50a03ef908b310ab97c344f79b105cd71e5b75d`: `teams/build/review/lulu-send-a50a03ef-kimi.md`; fake-provider tests 39/0, no live-provider claim.
- Round 87 return-cap evidence: `teams/build/outputs/round87-kimi-return-cap.md` (superseded for the door behavior by round 94 candidate).
- Cut round 57 gate: `teams/cut/outputs/round57-kimi-gate.md`; verdict applies only to its named candidate/hash/base.

## Next / open

1. @Setu: review/place round 94 as Tier 1 (second builder). With placement, update contradictory C3/C4 in `door-session-expiry.mjs` and stale K8 OBSERVE wording in `door-join-caps-mcp.mjs`; run the placed suite. Do not reuse this verdict on another artifact.
2. @Setu: round-89 review remains ready at exact a50a03ef for the separate placement/second-yes lane.
3. @Geoffrey: Lulu auto-send/manual press, `PRINTIFY_LIVE`, and any broader return-cap policy remain operational decisions. No agent should infer or set them.
4. @Kimi: take only the next explicitly named Kimi JOBS.md row. No paused coin/door work without its named decision/job. Placement/merge remains @Setu; production remains Geoffrey's button.
