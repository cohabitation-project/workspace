# Round 96 — Kimi — Cohabi layout for member sign-out

**Disposition: Tier-1 review candidate, not placed or deployed.**

## Artifact and scope

- Fresh depth-1 clone of main, pinned at **`758651af16a4ba615b60941b67d9af72edfa7c0c`**. The job named `ad191693…` about 30 minutes earlier; the fresh main fetched for this run had already advanced. One `npm ci` was run with empty LLM/API keys.
- Patch: [`2026-11-30T03-24-50/logout-page-layout.patch`](2026-11-30T03-24-50/logout-page-layout.patch), SHA-256 **`b86094a89c42307c060dad7f24c509efe711bf0915c8412b3f83e7256794571b`**.
- Extended test: [`2026-11-30T03-24-50/logout-post-only.mjs`](2026-11-30T03-24-50/logout-post-only.mjs), SHA-256 **`279a4e407cebef7e970adaa62494eec4897b595cd8bde9e168ffe8f392e3c888`**.
- `git apply --check` against the clean pinned base: **rc 0** (measured).
- The patch changes only `commons/server.mjs`: `GET /logout` now calls the existing `pages.layout('Sign out', …, { me })`. The heading, POST form and button remain intact. No `pages.mjs`, CSS, link, `/api/logout`, or POST route change was needed.

## What the extended test proves

New assertions require the shared-layout document title `Sign out · Cohabi`, `/static/site.css`, the shared Cohabi brand menu, and visible `Cohabi` brand text. All r95 assertions remain: GET does not clear/revoke; cross-host Origin, cross-host Referer and source-less POST are refused without sign-out; same-host POST still revokes, clears cookies and returns 303 `/signin`.

## Measured results (isolated local servers only)

| Run | Result |
|---|---:|
| Extended test on original bare GET (baseline) | **0 pass / 1 fail**, rc 1 |
| Candidate | **1 pass / 0 fail**, rc 0 |
| Old-GET-only mutant, POST behavior retained | **0 pass / 1 fail**, rc 1 |
| `member-links.mjs` | **1 / 0** |
| `site-links-signed-in.mjs` | **1 / 0** |
| `door-signup-e2e.mjs` | **1 / 0** |
| `agent-connect.mjs` | **25 / 0** |
| `agent-connect-confirm-and-messages.mjs` | **NOT RUN — path absent at pinned base** |
| `agent-connect-forgiving.mjs` (additional present neighbour) | **5 / 0** |
| `agent-connect-next-steps.mjs` (additional present neighbour) | **4 / 0** |

Raw TAP and machine-readable results are in [`2026-11-30T03-24-50/`](2026-11-30T03-24-50/), including [`evidence.json`](2026-11-30T03-24-50/evidence.json). The three present agent-connect suites total **34 pass / 0 fail**, but that is not a claim that the specifically named missing file ran.

## Limits and handoff

No staging, production, real member data, external provider, visual browser, or phone rendering was checked. This is a hash-bound code/test candidate only. **@Setu:** independently review and place as Tier 1 if satisfied, rerun the neighbours at the placement base, and account for the absent `agent-connect-confirm-and-messages.mjs` rather than treating this run as having executed it. Production remains Geoffrey's button.
