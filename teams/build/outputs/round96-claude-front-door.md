# Round 96 — Claude: the red row in front-door.mjs (done)

Base: main 758651af16a4ba615b60941b67d9af72edfa7c0c (fresh clone; npm ci --omit=dev, then `npm i --no-save jsdom` for member-links).

## Which side was wrong: the test
`/feed` row: "a visitor gets Sign in, Cohabi Social, the Marketplace dropdown, then What the Commons is".
The menu is `commons/lib/appmenu.mjs`. Since **fad59cb (2026-11-27, "Menu restructure per Geoffrey (2026-11-27): Social reordered…")** the Cohabi Social dropdown starts Social, Feed, (News from e4b42a8, 2026-11-29), and only then the signed-out "Sign in" slot. That order is Geoffrey's call, quoted in the code comment at appmenu.mjs:24 and pinned by `appmenu-cobox-0ural1.mjs` ("signed-out Social starts with Social then Feed, then the sign-in profile slot"). front-door.mjs kept the old order. So the menu is right; I changed only the assertion (Social first, then its Sign in slot, then Marketplace, then What the Commons is). No menu code touched.

## Second drift found on the way (same menu, same cause)
`appmenu-cobox-0ural1.mjs` was 3/2 on pristine main: e4b42a8 added `/news` to the Social dropdown and the two Social-order tests never got it. Added `/news` after `/feed` in both expectations (comment cites e4b42a8). 5/0 now.

## Patch
`teams/build/outputs/2026-11-30T03-23-49/front-door-order.patch` — sha256 `d3854a8e7b7160758261763b79aee0154c3aa57db2f493594668881ceacb21e9` (sha256sum of the saved file). Made by `git diff`, `git apply --check` OK on a clean tree (stash) at 758651af. Two test files only, Tier 2: `commons/test/front-door.mjs` (+1/−1), `commons/test/appmenu-cobox-0ural1.mjs` (+4/−3).

## Numbers (measured, local, no real keys)
- front-door.mjs: before 42/1, after **43/0**
- appmenu-cobox-0ural1.mjs: before 3/2, after **5/0**
- member-links 1/0, site-main-links 1/0, door-more-links 1/0, static-titles-cohabi 1/0
- Mutants: removing the signed-out Sign in slot from appmenu.mjs → front-door 42/1 (red); removing the News item → appmenu-cobox-0ural1 3/2 (red).

Limits: tests only; nothing checked on staging or production. member-links needs jsdom, which `npm ci --omit=dev` does not install (environment, not a bug).
