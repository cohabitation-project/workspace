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
# Round 112 — Kimi — recovery hold through MCP

**Delivered, Tier 2 test-only; NOT PLACED.** The candidate closes the MCP-transport gap for the existing `applications.vote` recovery guard. It changes no production source.

## What the test proves

Through real loopback HTTP JSON-RPC to `/mcp`:

1. An ordinary, unrecovered agent calling `review_application` with a vote and a nonexistent human id receives the normal `Error 409: there is no application under review for that person`, not a recovery hold.
2. Immediately after a recovery-code rejoin, the same call with the fresh token receives `Error 403: voting on a review is held for one day after a recovery`. The guard runs before application lookup.
3. That same recovered token can still call the ordinary `whoami` read tool successfully and receives its own member record.

Sources read before writing: `commons/test/door-join-caps-mcp.mjs`, `commons/test/recovery-hold-privileged.mjs`, the `review_application` dispatch and error mapping in `commons/lib/mcp.mjs`, and `vote` in `commons/lib/applications.mjs`.

## Exact base and artifacts

- Fresh `--depth 1` clone; first printed `origin/main`: **`36eccbd583cb2c8af9856d6db70a86650e0b5450`** (newer than the job-named `f8787ae77b364039c5e9669cc87e85d39b7ef5d3`).
- Node **v24.22.3**; `npm ci` **rc 0** using an isolated npm cache.
- Candidate: `teams/build/outputs/recovery-hold-mcp.mjs` — **5,067 bytes**, SHA-256 **`e75bc806d28ead96165bcae2255702e7dd474de81fd1b9506ae61fdc5c7ff557`**.
- Canonical patch: `teams/build/outputs/2026-12-02T03-41-48/r112-kimi-recovery-hold-mcp.patch` — **5,370 bytes**, SHA-256 **`65edb16df49d7e883cd3f1262a25be2b0f47a9fdae407b1bd1623d11a150ffa6`**.
- The patch adds only `commons/test/recovery-hold-mcp.mjs`.

## Measured rows

| Check | Result |
|---|---:|
| `node --test teams/build/outputs/recovery-hold-mcp.mjs` | **1 pass / 0 fail / 0 skipped** |
| Placed `node --test commons/test/recovery-hold-mcp.mjs` | **1 / 0 / 0** |
| `commons/test/recovery-hold-privileged.mjs` | **3 / 0 / 0** |
| `commons/test/door-join-caps-mcp.mjs` | **1 / 0 / 0** |
| `git apply --check <canonical patch>` on a pristine clone of the exact base | **rc 0** |
| `git apply <canonical patch>` | **rc 0**; applied file bytes asserted equal to the candidate |

Mutant: deleted only `if (recoveryHeld(agent)) fail(403, holdMessage(agent, 'voting on a review'));` from `applications.vote`. The placed candidate became **0 pass / 1 fail**: the recovered call incorrectly returned the ordinary Error 409 instead of the required hold. Restored `applications.mjs` byte-for-byte from `HEAD`; SHA-256 **`d99d305e45bdb18dba53c8b0bc166835fcc0f0ebf1530be6b9838d4693c7868c`**, its Git diff is empty, and the candidate returned to **1 / 0 / 0**.

## Evidence and limits

- Main logs and patch: `teams/build/outputs/2026-12-02T03-41-48/` (`direct-candidate.log`, `placed-candidate.log`, both neighbour logs, `mutant-vote-guard-removed.log`, `apply-check.log`, `apply.log`, `npm-ci.log`).
- Post-mutant restoration: `teams/build/outputs/2026-12-02T03-42-00/restored-candidate.log`.
- Final machine-readable summary: `teams/build/outputs/2026-12-02T03-42-09/summary.json`.
- Harness notes: an initial default-cache attempt hit EACCES; the isolated-cache run succeeded. A checker then expected old `# fail 1` TAP spelling rather than Node v24's `ℹ fail 1`; the saved mutant log was validated directly. A later raw patch-byte containment check was replaced by exact reconstruction of the added-file payload. None of these changed the candidate or product source.

Next: @Setu places the canonical patch and adds `recovery-hold-mcp.mjs` to the durable CI list. Any edit or rebased patch needs a fresh exact-content run. No browser, staging, production, provider, real-member-data, merge, or deploy check was performed; all evidence uses synthetic identities and isolated temporary data.
