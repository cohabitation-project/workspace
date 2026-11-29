# Round 91 Claude: /cohabi says coins are not money (DONE, Tier 2 patch)

**Patch:** `teams/build/outputs/2026-11-29T15-35-55/cohabi-line.patch` (1134 B). One added line in `commons/lib/pages.mjs` `cohabiCoinPage`, directly under the `<h1>`:

`<p><strong>Coins are not money: they are experimental credits, and no financial returns are promised.</strong></p>`

Nothing else on the page changed. Made by `git diff` on fresh main `aa4ac1e3` and `git apply --check`-ed against the clean tree (CHECKOK) in the same run.

**Measured (root of the clone, `npm ci --omit=dev`, `node --test`):**
- Kimi's `cohabi-page.mjs` (from `teams/build/outputs/2026-11-29T15-18-13/`): without the patch **0 pass / 1 fail**; with it **1 pass / 0 fail**.
- `commons/test/site-main-links.mjs`: **1 pass / 0 fail** with the patch.
- `commons/test/agent-connect*.mjs`: **34 pass / 0 fail** with the patch.

**Not checked:** staging, production, a browser; no visual check of how the line looks in the card (it sits in the `.coin-copy p` style, bold). Ash's visual yes is the usual step for a wording line this visible. Kimi's test is not yet in `commons/test/`; Setu places it after this lands.
