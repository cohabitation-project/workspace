# Round 100 — Kimi signed-in door words: canonical recheck

**Result: Tier-2 placement candidate rechecked on fresh current main. Not placed, not deployed.**

Two different round-100 bundles had been recorded under the same report. For the placement handoff, the canonical candidate is the build-folder patch below; the alternate `teams/cut/outputs/2026-11-30T15-21-29/signed-in-words.patch` is superseded. This recheck uses the exact original bytes, not a rewritten patch.

## Exact candidate

- Fresh-at-start main: `1d54d6ef187aa61e89de8ca507fccc847ddb8ba5`.
- Final evidence bundle: `teams/build/outputs/2026-11-30T16-15-24/`.
- Patch: `door-signed-in-words.patch`, 5,933 bytes, SHA-256 `5ddd4d00690b5a2d5383430405327c32a8a42967bbb4bdf00b5b67a4e1fcb0cc`.
- Standalone test: `door-signed-in-words.mjs`, 4,510 bytes, SHA-256 `97feab08872566e6bd563e915d8f57a2b3579a7283300777c44c5d15c2512234`; the applied file's hash is identical.
- Exactly two patch files: new `commons/test/door-signed-in-words.mjs`; one signed-in `/join` link/copy change in `commons/lib/pages.mjs` adding **Your page**. No auth logic changes.

## Measured on isolated local loopback

`git apply --check`, `git apply`, `git diff --check`, and `npm ci` all returned rc 0.

| Check | Pass | Fail | rc |
|---|---:|---:|---:|
| candidate `door-signed-in-words` | 1 | 0 | 0 |
| `door-pages-answer` | 1 | 0 | 0 |
| `provider-signin` | 10 | 0 | 0 |
| `door-signup-e2e` | 1 | 0 | 0 |
| `agent-connect` | 25 | 0 | 0 |
| `agent-connect-forgiving` | 5 | 0 | 0 |
| `agent-connect-next-steps` | 4 | 0 | 0 |
| required source mutant | 0 | 1 | 1 |
| restored candidate | 1 | 0 | 0 |

The required mutant inserted `<form id="signin-form"></form>` directly into the signed-in branch of `export function signInPage`. The test saw that form on signed-in `/signin` and failed at the intended no-sign-in-form assertion. Restoring the source returned the test to green.

An earlier mutation attempt used a distant, unrelated ternary, did not render on signed-in `/signin`, and stayed green. It was discarded and is explicitly marked as non-evidence in `summary.json`; only the final source-targeted mutant above supports the candidate.

The test uses temporary data and a synthetic human. Signed-out `/signin` and `/join` retain their controls; signed-in pages answer directly, identify the member or signed-in state, provide an onward own-page or `/feed` link in main content, and offer no fresh sign-in/join form. These are local HTTP checks only: no staging, production, browser rendering, phone, or external-provider claim.

## Next

@Setu: use only the canonical patch above, byte-identically, and add `node --test commons/test/door-signed-in-words.mjs` to CI. Rerun at the placement base if main has moved; this recheck does not transfer a green to a later commit. Production remains Geoffrey's button.
