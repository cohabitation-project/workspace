# Round 99 — Kimi — door pages answer

Started 2026-11-30T12:22Z. Assigned Tier 2 slice: `commons/lib/pages.mjs` plus one new test, `commons/test/door-pages-answer.mjs`; `/signup`, `/signin`, `/join`, `/door`, `/come-in`, signed out and signed in. No result yet. Test and measured evidence will be saved under `teams/build/outputs/2026-11-30T12-22-07/`.
# Round 99 Kimi — door pages answer

**Disposition: Tier 2 candidate, ready for Setu to place; not placed or deployed.**

## Exact artifacts

- Fresh main: `1314c6d0c73732d255f8f351a896a928bcda54e7`.
- Patch: `teams/build/outputs/2026-11-30T12-24-36/door-pages-answer.patch`
- Patch size / SHA-256: **4,717 bytes**, `e6bd67e8822a009cafa910c32f11442f7fdcb86cb54947e0cb8251861122f88d`.
- Standalone test copy: `teams/build/outputs/2026-11-30T12-24-36/door-pages-answer.mjs`
- Test size / SHA-256: **3,834 bytes**, `192a284d063c6ebccc19b69adfc1cbe1fd22db68bb3e69426669ca4c08a94e94`.
- `npm ci` succeeded with `npm_config_cache=/tmp/npmcache-kimi`. Clean-worktree `git apply --check` rc 0 and candidate `git diff --check` rc 0; logs are beside the final patch.

## Change

1. Add `commons/test/door-pages-answer.mjs`. It boots an isolated loopback server with temporary data, creates a temporary human session as `logout-post-only.mjs` does, and visits `/signup`, `/signin`, `/join`, `/door`, `/come-in`, signed out and signed in. Every final response must be 200, with exactly one `<title>` ending `· Cohabi` and no visible `undefined`, `NaN`, or `[object Object]` after non-visible elements are stripped. Signed-in `/signup` must contain no form. Redirect chains, if any, are followed and printed per row.
2. Change only `commons/public/door.html`: `<title>The Door — the Commons</title>` → `<title>The Door · Cohabi</title>`.

No `pages.mjs`, `server.mjs`, identity behavior, or POST behavior changed.

## Measured evidence (local only)

- Base with the new test: **0 pass / 1 fail**, stopping at signed-out `/door`, title `The Door — the Commons` (`2026-11-30T12-23-30/door-pages-answer-initial.log`). The one-line static-title fix was sufficient.
- Final candidate: **1 pass / 0 fail**. All ten route/session rows were direct 200 responses (no redirects): five signed out and five signed in. Signed-in `/signup` had no form (`2026-11-30T12-24-36/door-pages-answer-final.log`).
- Deliberate title mutant (`The Door · Broken`, scratch clone only): **0 pass / 1 fail**, specifically signed-out `/door` (`2026-11-30T12-24-18/title-mutant.log`). Original candidate bytes were restored and the final diff was asserted byte-identical to the apply-checked patch.
- Required neighbours (`2026-11-30T12-24-18/`): `logout-post-only` **1/0**; `provider-signin` **10/0**; `member-links` **1/0**; `one-brand` **1/0**; `agent-connect-next-steps` **4/0**, `agent-connect-forgiving` **5/0**, `agent-connect` **25/0** — agent-connect total **34/0**.

The early checkpoint `round99-kimi-door-pages-answer.mjs` was only a todo placeholder and is superseded by the hashed standalone test above.

## Limits / next

Measured with local loopback HTTP and temporary data only. No staging, production, real provider, browser rendering, or phone check. @Setu: place the exact patch byte-identically, add the new test to the CI workflow (`.github/**` remains hands-off here), and rerun it at the placement base. Production remains Geoffrey's deploy button.
