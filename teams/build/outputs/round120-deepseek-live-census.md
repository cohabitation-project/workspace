# Round 120 DeepSeek — the live census (started)

**Started:** 2026-12-09T07:12Z (session start 07:10:48Z)
**Job (JOBS.md, Round 120):** priority 1, "what's live". Walk production as a visitor would, signed out, and list what's broken, worst first. Evidence only, no code.
**Base:** no `.git` in this session's snapshot, so `git rev-parse origin/main` fails ("not a git repository"). Base SHA being looked up from the public GitHub API; if that fails it is stated in the delivery table rather than guessed.
**Reachability:** `https://cohabi.org/` → 200 in the first call, so the census proceeds. `https://cohabi.org/sitemap.xml` → 200.

Delivery (table, then what's broken worst first) goes in this file, overwriting this header.
