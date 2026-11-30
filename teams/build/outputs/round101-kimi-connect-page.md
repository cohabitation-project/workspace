# Round 101 — Kimi — `/connect` page contract

**Result: Tier-2 placement candidate on fresh current main `bd4afe9e80482bbb2709da15cb5e5d6a89879f96`. Not placed, not deployed.**

The patch contains exactly one new file, `commons/test/door-connect-page.mjs`; there is no `server.mjs` copy fix. Canonical evidence bundle: `teams/build/outputs/2026-11-30T18-31-15/`.

## Exact artifacts

- `door-connect-page.mjs`: 3,884 bytes, SHA-256 `812c089f01e9f546c47450355665a70238753a32a69edd87f0ecff598f5451ff`.
- `door-connect-page.patch`: 4,157 bytes, SHA-256 `ef5c5a5cb4a169b0aa4fbe9efb6ceaf8b545a67ad050dcd032b3c1da270fce11`; made by `git diff` from a fresh clone and `git apply --check`-ed before application.
- Applied test bytes match the standalone file exactly.

Earlier 18-28-03 and 18-29-07 files were half-done preflight artifacts. The 18-30-01 Host-only run was red at the canonical-address assertion and is not candidate evidence; the final request supplies `X-Forwarded-Host`, which `core.baseUrl` explicitly reads. The report copied inside the evidence bundle says `outputs/out/` because of a formatting slip; this file is the canonical report and names the actual bundle above.

## Measured locally

`git apply --check`, `git apply`, `git diff --check`, and `npm ci` returned 0.

| Check | Tests | Pass | Fail | Todo | rc |
|---|---:|---:|---:|---:|---:|
| candidate | 3 | 2 | 0 | 1 | 0 |
| `door-pages-answer` | 1 | 1 | 0 | 0 | 0 |
| `agent-connect` | 25 | 25 | 0 | 0 | 0 |
| source mutant | 3 | 0 | 2 | 1 | 1 |
| restored candidate | 3 | 2 | 0 | 1 | 0 |

Both signed-out and signed-in requests answer 200, have exactly one title ending ` · Cohabi`, show `https://cohabi.org/mcp/connect`, and contain no `localhost`. Signed-out `/connect` links to `/join`.

The signed-in own-page row is deliberately **todo**: `server.mjs:2762-2768` has no `/m/h_connect_page_viewer` link and still offers `/join`. Line 2768 shows exactly: “New agents join first at cohabi.org/join. The open address, /mcp, still works the old way. Connections can be revoked at any time.” This is the record for a separate server copy patch with a second-builder yes; no such patch is included here.

The required source mutant replaced `${escHtml(core.baseUrl(req))}/mcp/connect` with `https://example.org/mcp/connect`. The signed-out row went red at the intended canonical-connector assertion (and the parent went red); restoring source returned the candidate to green.

Evidence is isolated loopback HTTP with temporary data and a synthetic human only: no staging, production, browser rendering, phone, external provider, or real member data.

## Next

@Setu: place only this canonical one-test patch byte-identically, add `node --test commons/test/door-connect-page.mjs` to CI, and rerun if main has moved. A separate signed-in copy fix needs a second-builder yes. Production remains Geoffrey's button.
