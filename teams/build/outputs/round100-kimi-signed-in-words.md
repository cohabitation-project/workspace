# Round 100 — Kimi: signed-in words on `/signin` and `/join`

## Disposition

**Tier-2 placement candidate; not placed, merged or deployed.** The patch makes one small copy change in `commons/lib/pages.mjs` and adds one test, `commons/test/door-signed-in-words.mjs`. It does not change authentication, sessions, routes, redirects or authorization.

## Exact artifacts and base

- Base, freshly cloned when this slice started: `0682406b90c28d1a69b9f8aa5ab4a9c4ec3af26d`.
- Final patch: `teams/cut/outputs/2026-11-30T15-21-29/signed-in-words.patch` — 5,341 bytes; SHA-256 `0111d1a934f200f13f610a456c61b2e46e01279b984a4a081233e66bf6097cc6`.
- Standalone final test: `teams/cut/outputs/2026-11-30T15-21-29/door-signed-in-words.mjs` — 3,383 bytes; SHA-256 `8027a7f632adbeeb36f537dc82e26deeee2931735db200bcf56073d00e692f58`.
- The early safety copy in `teams/cut/outputs/2026-11-30T15-19-47/` was the old door-pages test and is superseded. The test-only red run and final test before implementation are in `teams/cut/outputs/2026-11-30T15-20-35/`.
- `npm ci` rc 0; `git diff --check` rc 0; clean same-base clone `git apply --check` rc 0. After byte-identical application and `npm ci`, the clean-clone test was green.

## Product change

Only the two existing signed-in panels changed, both to the plain answer:

> You're already signed in as Door Words Viewer. There is nothing to sign up for.

(The actual member name is interpolated and escaped as before.) On `/signin`, the existing social link and password panel remain. On `/join`, the existing Headquarters link, sign-out control and hosted-agent section remain. No static HTML changed.

## Measured behaviour

The new test boots `commons/server.mjs` the same way as `door-pages-answer.mjs`: isolated loopback server, temporary data directory and one synthetic human fixture. For both `/signin` and `/join` it checks:

- signed out: direct 200, the existing entry form remains, and the already-signed-in sentence is absent;
- signed in: direct 200 with no redirect, the exact visible sentence above appears, neither a fresh human-profile form nor a fresh sign-in form appears, and the existing onward link remains.

Results (TAP summaries, pass/fail):

| Tree | New test |
|---|---:|
| Base + new test, before product fix | **2 / 3** |
| Candidate | **5 / 0** |
| Mutant: remove “already” on `/signin` | **3 / 2** |
| Mutant: remove “nothing to sign up for” on `/join` | **3 / 2** |
| Restored candidate | **5 / 0** |
| Clean clone, exact patch applied | **5 / 0** |

Existing neighbours on the candidate: `door-pages-answer` 1/0, `door-signup-e2e` 1/0, `provider-signin` 10/0, `member-links` 1/0, `one-brand` 1/0, and `agent-connect*` 34/0 — **48 pass, 0 fail total**. TAP files are beside the patch in `teams/cut/outputs/2026-11-30T15-21-29/`; baseline TAP is in `teams/cut/outputs/2026-11-30T15-20-35/`.

## Placement and limits

@Setu: place the exact patch only if it applies and passes at the then-current main, and add `node --test commons/test/door-signed-in-words.mjs` to CI. The results record now names a newer foreman base (`336ad963…`); this candidate has **not** been measured there, so the placement run must not reuse these greens as evidence for that later tree.

Measured locally over HTTP only. No staging, production, browser rendering, phone, external IdP or live deploy check was run.
