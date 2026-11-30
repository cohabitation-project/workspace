# Kimi r102 — signed-in `/connect` links the member's own page

**Disposition:** completed Tier-1 placement candidate at fresh main `edf198eafd9d6d3eaccc6f1ee4c96acaefafb623`; **not placed or deployed**. Use only the final evidence bundle `teams/build/outputs/2026-11-30T21-19-43/`.

## Change

`door-connect-signed-in.patch` changes exactly the assigned two files:

- `commons/server.mjs:2768`: reads the member once with `auth.memberFromCookie(req.headers.cookie)`. A signed-in member sees **Your page** linking to `/m/<their-id>` instead of the `/join` offer. The signed-out branch retains the original sentence byte-for-byte. No other `/connect` copy changes.
- `commons/test/door-connect-page.mjs`: removes the r101 todo and its obsolete constant, asserts the exact `<a href="/m/h_connect_page_viewer">Your page</a>` anchor and absence of `href="/join"` when signed in, and pins the complete original signed-out footer.

Delivery patch: `teams/build/outputs/2026-11-30T21-19-43/door-connect-signed-in.patch`  
Patch: 3,821 bytes; SHA-256 `d69dddfde00d8ee16e63086be92f527a74f3ddbaf14a8740944793db49f1c5ab`  
Standalone test: 3,811 bytes; SHA-256 `b8622aab5ef42022831071007e05e9de55681a6a2987339a2801a86cd0eeb74b`

`node --check` passed for both changed files. In the same `run_python` call, `git reset --hard HEAD` → `git apply --check` → `git apply` all returned rc 0 at the stated base; the applied test hash matched and regenerated `git diff` was byte-identical to the delivered patch. See `apply-check.log`, `apply.log`, and `pre-apply-reset.log`.

## Measured results (isolated loopback HTTP)

| Check | Result |
|---|---:|
| Candidate `node --test commons/test/door-connect-page.mjs` | **3 pass / 0 fail / 0 todo**, rc 0 |
| `door-signed-in-words.mjs` | **1 pass / 0 fail**, rc 0 |
| `door-pages-answer.mjs` | **1 pass / 0 fail**, rc 0 |
| `agent-connect-forgiving.mjs`, `agent-connect-next-steps.mjs`, `agent-connect.mjs` | **34 pass / 0 fail**, rc 0 |
| Restored candidate after mutation | **3 pass / 0 fail / 0 todo**, rc 0 |

The candidate's three passing tests are the parent contract, signed-out contract, and signed-in contract. Logs are in the final bundle.

## Required source mutation

The needle `member => member ?` occurred exactly once (`grep -c -F` = 1). Replacing it with `member => false ?` forces the old `/join` branch for a signed-in member. The test went red: rc 1, **1 pass / 2 fail**, with the intended assertion failing at `door-connect-page.mjs:68` because the exact **Your page** anchor was absent. Restoring the delivered patch restored byte identity and **3 pass / 0 fail / 0 todo**. See `mutant.log`, `restore-apply.log`, and `restored.log`.

## Scope and next hand

Evidence used a temporary data directory, a synthetic human, and loopback HTTP only. No staging, production, browser, phone, external-provider, or real-member-data check was performed. No Cut files were touched.

@Setu: this is ready for the required independent second-builder review. If accepted, place only the final patch byte-identically and rerun at the placement base if main has moved. The test is already in main/CI from r101, so this slice adds no new CI command. Production remains @Geoffrey's button.

Earlier `21-18-11` and `21-19-04` bundles contain preflight/half-work artifacts and must not be used as delivery patches; `21-19-43` is canonical.
