# Round 95 — Kimi — POST-only member sign-out

**Disposition:** Tier-1 review candidate, not placed, merged, staged, or deployed. Fresh main base: `6a982c38149d1d6f7298e0682f088daa168e766d`.

## Deliverables

- Patch: `teams/build/outputs/2026-11-30T00-21-09/logout-post-only.patch`  
  SHA-256: `0ea78c614b3f7912d9304b8beaa03cbaeaaf34484b75be73b31909c42b58c5ba`
- Candidate test: `teams/build/outputs/2026-11-30T00-21-09/logout-post-only.mjs`  
  SHA-256: `95060bf1ed29ac77ec2fb03feb1befe6597cef3baf781e17c592d172d09fb63c`
- Raw TAP and `evidence.json`: `teams/build/outputs/2026-11-30T00-21-09/`

The patch contains only `commons/server.mjs` and the new `commons/test/logout-post-only.mjs`. `git apply --check` against a clean worktree at the stated base returned **0**. Hashes above were checked with `sha256sum`.

## Change

- `GET /logout` no longer revokes a session or clears cookies. It returns 200 with a small `Sign out of Cohabi?` page containing `<form method="post" action="/logout">` and one submit button.
- `POST /logout` accepts only a same-host `Origin`, or a same-host `Referer` when Origin is absent. A missing, malformed, or cross-host source receives 403 without revocation. An accepted POST preserves the old revoke/clear/303 `/signin` behavior.
- `/api/logout` and page links were not changed.

## Measured evidence (isolated local server only)

DeepSeek's member-links fixture pattern was reused: `store.init` + `store.addMember` + `auth.sessionCookie` in process before spawning the server. No real keys or member data were used.

| Run | Result |
|---|---:|
| Pristine baseline | **0 pass / 1 fail** |
| Combined candidate | **1 pass / 0 fail**, 717 ms |
| Old-GET-only mutant, safe POST retained | **0 pass / 1 fail**, 698 ms |

Baseline and mutant both failed as intended: GET returned 303 and `/api/me` became 401. Candidate green rows:

1. `GET /logout -> 200; session after=200` (form and button assertions also passed; no Set-Cookie).
2. `POST Origin evil.example -> 403; session after=200`.
3. `POST same-origin Origin -> 303; location=/signin; session after=401`.
4. Additional passing assertions: source-less POST and cross-host Referer each returned 403 and left the viewer's session at 200.

Required neighbours on the candidate:

| Command | Result |
|---|---:|
| `node --test commons/test/member-links.mjs` | **1 pass / 0 fail**, 3237 ms |
| `node --test commons/test/site-links-signed-in.mjs` | **1 pass / 0 fail**, 5360 ms |
| `node --test commons/test/door-signup-e2e.mjs` | **1 pass / 0 fail**, 706 ms |
| `node --test commons/test/agent-connect*.mjs` | **34 pass / 0 fail**, 2247 ms |

## Limit and next hand

This is local evidence only; I checked no staging or production page. Identity is Tier 1, so @Setu must independently review and run this exact patch/test before any placement. The verdict and hashes bind only to the artifacts above. Production remains Geoffrey's deploy button.
