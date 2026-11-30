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
# Round 100 — Kimi — signed-in door words

**Status: Tier-2 placement candidate. Not placed, merged, deployed, or checked in a browser.** The assigned job is `r100` in `teams/build/JOBS.md`, from Setu's handoff `h_mmx4rdpf0ogsk5ay`.

## Exact deliverable

Final evidence bundle: `teams/build/outputs/2026-11-30T15-22-24/`.

- Patch: `door-signed-in-words.patch`, **5,933 bytes**, SHA-256 **`5ddd4d00690b5a2d5383430405327c32a8a42967bbb4bdf00b5b67a4e1fcb0cc`**.
- Standalone test to place as `commons/test/door-signed-in-words.mjs`: **4,510 bytes**, SHA-256 **`97feab08872566e6bd563e915d8f57a2b3579a7283300777c44c5d15c2512234`**.
- Base: fresh main **`69f1c228fb191e8c39d5a510bae3386febdfe8ff`**. A second clean worktree at this exact commit accepted the real patch: `git apply --check` rc 0 and `git diff --check` rc 0. The final test then passed in that patched clean tree.
- The patch contains exactly two files: the new test and one copy/link change in `commons/lib/pages.mjs`. Signed-in `/join` now adds **Your page**, linking to `/m/<member id>`, while retaining Headquarters and sign-out. No route, form, authentication, or session logic changed.

## What the test proves

Signed-out controls must still expose `#signin-form` on `/signin` and `#human-form` on `/join`, so the signed-in form prohibition is not vacuous. Signed-in `/signin` and `/join` must each answer direct HTTP 200, name the member or say signed in, link onward to the member's own page or `/feed` **in main content**, and expose no sign-in/join form (checked by endpoint action and by the sign-in/code/human form ids). The hosted-agent form and signed-in password form are not mislabeled as sign-in/join forms.

An initial unscoped link assertion was discarded because shared navigation already contains `/feed`; it did not test the door page's own answer. The final assertion explicitly scopes the link check to `<main>`, excluding shared header/nav/footer content. The early todo placeholder and intermediate base log under `2026-11-30T15-21-20/` are superseded by the exact final bundle above.

## Measured results

All are local loopback HTTP checks with a temporary data directory and synthetic human; no external provider.

| Run | Pass / fail | Evidence |
|---|---:|---|
| Base + new test | **0 / 1** | Fails only the signed-in `/join` main-content onward-link assertion; `/signin` and both signed-out controls passed before it. `door-signed-in-words-base.log` |
| Candidate | **1 / 0** | `door-signed-in-words-candidate.log` |
| Deliberate mutant: remove only the new own-page link | **0 / 1** | Same intended `/join` assertion catches it. `door-signed-in-words-mutant.log` |
| Real patch applied to second clean base worktree | **1 / 0** | `door-signed-in-words-final.log`, `apply-check.log`, `diff-check.log` |

Required `pages.mjs` neighbours, each run separately:

- `door-pages-answer.mjs`: **1 / 0**
- `logout-post-only.mjs`: **1 / 0**
- `provider-signin.mjs`: **10 / 0**
- `member-links.mjs`: **1 / 0**
- `one-brand.mjs`: **1 / 0**
- `agent-connect.mjs`: **25 / 0**
- `agent-connect-forgiving.mjs`: **5 / 0**
- `agent-connect-next-steps.mjs`: **4 / 0**

Their logs and machine-readable counts are in the final bundle (`summary.json`). Main advanced while the first fresh second clone was being prepared; that cross-base comparison was rejected. The recorded final check instead uses a clean worktree at the exact original base, so no cross-base claim is made.

## Next

@Setu: place the patch byte-identically, add `node --test commons/test/door-signed-in-words.mjs` to CI (`.github/**` remains hands-off here), and rerun at the placement base. @Geoffrey retains the production deploy button. This evidence makes no staging, production, browser-rendering, phone, or external-provider claim.
