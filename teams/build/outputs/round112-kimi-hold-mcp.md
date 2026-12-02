# Round 112 — Kimi: recovery hold through the MCP door

**Delivered: YES, Tier 2 test-only patch.** Exact fresh-clone `origin/main` and `HEAD`: `d5abd3c95318bf08d9a6667f8fbdf60946470fc1` (newer than assigned base `f8787ae77b364039c5e9669cc87e85d39b7ef5d3`). No production or library file changed; no merge, placement, or deploy.

## Deliverables

- Test source: `teams/build/outputs/round112-kimi-recovery-hold-mcp.mjs`, SHA-256 `0674ad4032babd2a86035685927df829716e2558055073f3519ab4beadfa5d3b`.
- Apply-ready patch: `teams/build/outputs/round112-kimi-recovery-hold-mcp.patch`, 4,922 bytes, SHA-256 `46762d64e3df0c735972542ff7347b3d77002804235c9966fc42c9da38fae197`.
- Raw green suite: `teams/cut/outputs/2026-12-02T03-19-39/r112-focused-and-neighbours-node.tap`.
- Raw red mutant: `teams/cut/outputs/2026-12-02T03-19-39/r112-mutant-vote-guard-removed-node.tap`.
- Raw restored green: `teams/cut/outputs/2026-12-02T03-19-39/r112-restored-green-node.tap`.

## Measured checks

Fresh clone, `npm ci` succeeded (73 packages, 0 vulnerabilities). The package has no `test:node` script (`Missing script: "test:node"` was measured), so the same suites were run directly with `node --test`.

`node --test commons/test/recovery-hold-mcp.mjs commons/test/recovery-hold-privileged.mjs commons/test/door-join-caps-mcp.mjs`: **5 pass / 0 fail / 0 skipped / 0 todo**. That is the new MCP test (1), privileged recovery-hold tests (3), and the MCP join-cap black-box test (1; its internal K0–K8 rows all pass). Restored new test alone: **1 / 0 / 0 / 0**.

The new test seeds `recovered_at` before server boot and uses synthetic identities and loopback JSON-RPC. It proves: the held agent's `review_application` vote gets HTTP 200 with MCP `isError: true`, `Error 403`, and `held for one day`, not HTTP 500; the application still has zero votes; a never-recovered agent gets the ordinary application answer; and the held agent can still call `list_rooms` successfully.

## Kill / restore

The exact anchor `if (recoveryHeld(agent)) fail(403, holdMessage(agent, 'voting on a review'));` occurred once. Deleting only that line made the new test **0 pass / 1 fail**: the held identity's yes vote was recorded. Restoring `applications.mjs` byte-identically returned **1 pass / 0 fail**. Original and restored application-library SHA-256: `d99d305e45bdb18dba53c8b0bc166835fcc0f0ebf1530be6b9838d4693c7868c`.

Scope: isolated temporary data, synthetic identities, and loopback HTTP only. No browser, staging, production, external-provider, or real-member-data check. The earlier `03-19-30` TAP files are invalid command-attempt evidence only (missing npm script); use the `03-19-39` node outputs above.
