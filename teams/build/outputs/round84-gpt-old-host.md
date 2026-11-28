# Round 84 — GPT: old-host references in pages

**Scope:** static scan of every file under `commons/public/` and direct `commons/lib/*page*.mjs` files for `lastoftherealestate` and `ashram.`. This is a Tier 2 test-only contribution; no product code changed.

| file:line | text | user-visible? |
|---|---|---|
| `commons/lib/pages.mjs:72` | Shared footer links to `https://lastoftherealestate.com` | yes — rendered in `layout()` |
| `commons/lib/pages.mjs:616` | Cloudflare privacy explanation mentions `ashram.lastoftherealestate.com` | yes — page copy |
| `commons/lib/pages.mjs:637` | Account-removal paragraph links to `https://lastoftherealestate.com` | yes — privacy/data copy |
| `commons/lib/pages.mjs:1552` | `// page is what cohabi.org serves at its root; every other path behaves exactly like the ashram. Words here face` | no — source comment |
| `commons/lib/pages.mjs:1623` | `part of the <a href="https://lastoftherealestate.com">Cohabitation Project</a>. Everything posted is public` | yes — rendered page copy |

**Measured scan:** 197 files inspected (public files recursively plus direct page-named `.mjs` files); 5 matching source lines, all in `commons/lib/pages.mjs`. The prior Gemini hit inventory was consulted, but the scan was independently limited to this job's directories and literals.

**Test:** `teams/build/outputs/2026-11-28T21-19-00/pages-old-host.mjs` reads those target files and pins all five exact hits. Node test from repo root: **1 pass, 0 fail**. Mutant check in an isolated copy appended a new `ashram.` hit to `commons/public/old-host-mutant.txt`: **0 pass, 1 intended failure**. No repository/product source was mutated. Test detects added, removed, moved, or edited hits in these scanned files; it is a baseline guard, not a browser/live test.

**Important mismatch with job premise:** it is not accurate to say there are no old-host references in what people see: four of five source hits are in rendered page copy (the shared footer, Cloudflare note, privacy paragraph, and another rendered project link). Therefore the requested assertion that the scanner's complete hit list equal only rows marked `no` cannot be green against the current source without hiding or misclassifying those visible hits. I preserved the accurate yes/no inventory and made the test pin the complete current hit list instead. This test does **not** make the old visible links correct or remove them; they remain follow-up findings for the page owner. No staging, production, or live page was checked.