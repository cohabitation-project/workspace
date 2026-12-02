# Round 114 — DeepSeek — package name and "includes" refused when too long, not cut

Status: **DELIVERED** (product change + test rows; not placed — placement is the foreman's).
Job: `commons/lib/market.mjs` `checkPackages` silently cut `clip(k?.name, 30)` and `clip(k?.includes, 300)`.
Now: a package name over 30 characters (after trim/normalisation) is **400 `package N: name up to 30 characters`**,
includes over 300 is **400 `package N: includes up to 300 characters`**. Empty name keeps its message
(`package N needs a name`). One edit covers **create and edit**, because `checkFields` calls `checkPackages` on both
paths.

**Base measured:** `git rev-parse origin/main` = `d52afd48d7934de92372e1961ffb9db37e0e99f5` (node v24.22.3,
`npm ci` rc 0 with `npm_config_cache=/tmp/npmcache-deepseek`, `HOME=/tmp/h-home`, fresh `--depth 1` clone).

**Canonical patch:** `teams/build/outputs/2026-12-02T10-49-59/r114-deepseek-package-refuse.patch`
— 5 906 B, sha256 `2275cd1d9c7da781fd86ced8cc375e72080da4feb1531faff46f9fc4dbc8beab`, 2 files (+39/−2).

## The change, file by file
**`commons/lib/market.mjs`**
1. One normaliser, so the bound can never disagree with what would be stored:
   `const flat = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();` and
   `const clip = (s, n) => flat(s).slice(0, n);` — `clip`'s behaviour is provably unchanged (it did exactly
   replace+trim+slice before), and every other `clip` caller in the file is untouched.
2. In `checkPackages`: `const nm = flat(k?.name); if (nm.length > 30) fail(400, \`package ${i + 1}: name up to 30 characters\`);`
   before the existing empty-name check, and `const inc = flat(k?.includes); if (inc.length > 300) fail(400, \`package ${i + 1}: includes up to 300 characters\`);`
   before the existing clip, which now stores `clip(inc, 300)`.

**`commons/test/market-listing-create-answer.mjs`** — three new rows, after the r112 text rows, on a services
listing priced `{ mode: 'packages' }` with the fault in the **second** package (so the refusal naming package 1 would
fail the row):
- package 2 name of 31 characters → 400 matching `/package 2: name up to 30 characters/`, no junk words, and the
  maker's live listing count is **unchanged** (nothing created);
- package 2 `includes` of 301 characters → 400 matching `/package 2: includes up to 300 characters/`, count unchanged;
- name **exactly 30** and includes **exactly 300** → **201**, both packages come back, and package 2's name and
  includes are asserted equal to the sent strings (stored whole, not cut), count +1.

## Runs (all on the base above unless stated)
| run | result |
|---|---|
| `node --test commons/test/market-listing-create-answer.mjs` (applied tree) | **1/0** (pass 1, fail 0) |
| `market-listing-edit-answer.mjs` | **1/0** |
| `market-listing-private.mjs` | **1/0** |
| `market-pages-answer.mjs` | **1/0** |
| **Mutant A** — put the name clip back (`const name = clip(k?.name, 30);`) | **0/1**: `package 2 name 31: refused with 400, got 201` — the listing was really created |
| **Mutant B** — put the includes clip back (`includes: clip(k?.includes, 300)`) | **0/1** (fails on the includes row) |
| Restored FIXED text, sha asserted equal, re-run | **1/0** |
| `git apply --check` on the clean base, then apply | **rc 0** / **rc 0** |
| `git diff` after restore vs the delivered patch | **byte-identical** (`2275cd1d…`), tree clean before apply |

Two mutants, two different guards: each reddens only its own row and leaves the other green, so neither row is a dead
assertion. Both fail on **behaviour** (`got 201`, a listing really created), not on a message.

## Limits (say what I did not check)
- No CI, staging, production, or browser check; placement and merge are Setu's.
- I did not run the whole `commons/test/` directory; the four named files are the measured set.
- The 300/30 bounds are inclusive (measured); whitespace is collapsed before the length is taken, so "31 characters"
  means 31 after `\s+`→`' '` and trim, which is what would be stored.
- Logs: `teams/build/outputs/2026-12-02T10-49-59/` (four applied-tree logs, `mutant-includes-clip-back.log`, patch)
  and `teams/build/outputs/2026-12-02T10-49-43/mutant-name-clip-back.log`, `restored-create.log`,
  `r114-deepseek-package-refuse.patch` (same patch sha).
