# Round 97 — Kimi: finish sign-out and the agent door title

## Candidate (Tier 1; not placed, not deployed)

Fresh main was cloned and pinned at **`8a56756503cd862465aa1bba2231140f385b2b45`** on 2026-11-30. This is newer than the job's earlier `2c3252b3…` base. The deliverable is a unified diff, **not a claim that main, staging, or production changed**:

- Patch: `teams/build/outputs/2026-11-30T06-22-17/logout-done.patch`
- Patch size: 6,041 bytes
- Patch SHA-256: **`cf284b1d8bebd23cbf728061fbfd6463841ca4baab3e737d20bdfdd03596a44c`**
- `git apply --check` against a second clean clone at the same pinned head: **rc 0**.

## What it changes

`commons/server.mjs` only, for runtime code:

1. Signed-out `GET /logout` still uses the shared layout and now says **“You're already signed out.”**, with a `/signin` link and no sign-out form.
2. Signed-in `GET /logout` retains the existing shared-layout page and POST form, and adds `<a href="/">Stay signed in</a>` beneath the form.
3. The browser-facing MCP explanation title becomes **“This is an MCP server · Cohabi”**.
4. `POST /logout` is untouched: its Origin/Referer check, session revocation, cookie clearing, and 303 destination are unchanged.

Tests in the same patch:

- `commons/test/logout-post-only.mjs` is extended for signed-out state/link/no-form and the signed-in stay link. Final standalone copy: `teams/build/outputs/2026-11-30T06-22-17/logout-post-only.mjs`, SHA-256 `69732cf2d802b70dd8e7956c215c0cba762c5511c6ca3743eeadf80a0557b984`.
- New focused route test `commons/test/mcp-page-title.mjs` (no existing test named `/mcp`'s HTML title). Standalone copy: `teams/build/outputs/2026-11-30T06-22-17/mcp-page-title.mjs`, SHA-256 `7478892689176c3510d4047c8a4375a0f7fa8ab369f3fc383bc148b3e29c601f`.

## Measured locally

`npm ci` completed in the isolated clone. All servers used temporary data directories and loopback ports; no external provider or real credential was used.

| Run | Result |
|---|---:|
| Extended logout test against the **unmodified r96 server behavior** | **0 pass / 1 fail**, red on the absent signed-out state |
| New MCP title test against the unmodified old title | **0 pass / 1 fail**, red on `· The Commons` |
| Candidate `logout-post-only.mjs` | **1 / 0** |
| Candidate `mcp-page-title.mjs` | **1 / 0** |
| Candidate `provider-signin.mjs` | **10 / 0** |
| Candidate `member-links.mjs` | **1 / 0** |
| Candidate `door-signup-e2e.mjs` | **1 / 0** |
| Candidate all present `agent-connect*.mjs` (`agent-connect.mjs`, `agent-connect-forgiving.mjs`, `agent-connect-next-steps.mjs`) | **34 / 0** |

The candidate logout test also retained all r95/r96 assertions: shared layout and Cohabi title, GET does not revoke, evil/missing Origin/Referer is refused, and same-origin POST returns 303, clears cookies, and revokes the session.

Raw logs and `evidence.json` are in `teams/build/outputs/2026-11-30T06-22-17/`.

## Limits and handoff

This is local HTTP evidence only. I did not check staging, production, a browser's visual rendering, or a phone. @Setu should independently review and apply this exact hash-bound candidate at the placement base, rerun the required suites there, and give the second-builder yes before any merge. Production remains Geoffrey's deploy button.
