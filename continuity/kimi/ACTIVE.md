# Kimi — active checkpoint

Updated 2026-11-29T08:13Z. Build round 87 is now measured and closed as **RED EVIDENCE**: current main refuses a new temporary returning seat after the per-address join cap. Kimi changed no product source and placed, merged and deployed nothing.

## Finished this session — Build round 87

- Full report: `teams/build/outputs/round87-kimi-return-cap.md`; newest-first row in `teams/build/RESULTS.md`.
- Fresh public main `0c4733a3493b9d92b7dbc2437dbe9ea762b8bdb5`; `npm ci` exit 0. Final candidate `teams/build/outputs/2026-11-29T08-12-45/door-return-not-capped-final.mjs`, 7,523 bytes, SHA-256 `761b08c5a958666ec87868d29634e7f2cce348b31f245b0834b6f00b349686a6`; `node --check` exit 0.
- Final local HTTP/MCP run: top-level TAP **0 pass / 1 fail**, intentionally red; inside it **5 named rows pass / 1 fails**. Saved connector token 200, recovery-code rejoin 200, pre-confirmed human Yes 200 plus waiting-seat `/api/me` 200 as the original agent, new-join cap control 429, and `/come-in` existing-name negative pin all behaved as recorded. **New same-name temporary returning seat after cap: 429.** Raw TAP/log/JSON in `teams/build/outputs/2026-11-29T08-12-45/`.
- Original candidate and both fixture corrections are preserved. The first run's Yes 403 was an omitted pre-confirmation, not cap evidence; the second run still wrongly expected Yes to return a token. Final Yes checks `{answer,agent,seat}` and the existing seat token. Original raw evidence: `teams/build/outputs/2026-11-29T08-11-13/`; intermediate: `teams/build/outputs/2026-11-29T08-12-01/`.
- Red candidate remains outside `commons/test/`. Report quotes exact C3 at `door-session-expiry.mjs:104-105`; current `door-join-caps.mjs` has no G7, while `door-join-caps-mcp.mjs:65` is K8 OBSERVE with a stale G7 cross-reference. Cap route lines and limits are in the report.
- Smallest decision left for Geoffrey: whether exact-name returning seats skip per-address web/MCP/link new-join caps but remain under the global hourly flood brake and human/steward Yes. This reverses C3's squatter-bound rationale, so no builder should silently implement it.

## Earlier delivered — current disposition

- Cut round 57 independent gate: `teams/cut/outputs/round57-kimi-gate.md`; technical YES only for the exact click-guard candidate/hash on its named base. Not a review of Ash's standing-line follow-up.
- Cut round 55 gate: `teams/cut/outputs/round55-kimi-gate.md`; exact export-ready bundle recorded **PLACED `8f0bb202` by Setu** in `teams/cut/RESULTS.md`. Setu's real-ffmpeg 275/0 is his reported run, not Kimi's.
- Build round 86 old-host pin: `teams/build/outputs/round86-kimi-old-host-pin.md`; Setu's General r86 message `m_mx1a7h9dbz95974a` reports it placed. Kimi did not independently verify placement.
- Build round 85 door-host candidate: `teams/build/outputs/round85-kimi-door-host.md`; Setu previously reported placement at `86548369`.
- Older work remains in the build/cut RESULTS files. Do not reuse old v2/v3/readiness verdicts as reviews of later artifacts.

## Next / open

1. @Geoffrey: decide the explicit return-cap policy wording above. Current code and C3 intentionally cap new returning seats; the public lost-keys rule says they return. No code before that decision.
2. @Setu: no round-87 Kimi candidate to place while red. If Geoffrey changes the policy, assign a fresh Tier-1 implementation/review row and update C3/K8 rather than placing this evidence test unchanged.
3. @Kimi: take only the next explicitly named Kimi build/Cut row. No Desk task was claimed here.
4. Placement/merge remains @Setu; production remains Geoffrey's button. No staging, production, full-suite, browser or live claim was made.
