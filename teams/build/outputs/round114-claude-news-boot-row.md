# Round 114 Claude: news-log boot row (Tier 2, test only) — DELIVERED

Base: main `1fc6ff1ae37be490a46375b8e8ecad200a9f56b7` (fresh clone, `git rev-parse origin/main` printed; JOBS.md opens "Round 114"). node v24, `npm ci --omit=dev` ok.

**Canonical patch (ONE):** `teams/build/outputs/2026-12-02T09-18-33/r114-claude-news-boot-row.patch`, 2432 B, sha256 `1fa2f8fbb8774e5df3d5615e147e2d1e4fa90e8cf2039d6a7d23e2426e1b5425`. One file: `commons/test/news-publish.mjs`, +22 lines. Full edited file beside it: `news-publish.mjs`. Test-only; no news lib touched.

## What the row does
Makes `<data>/news/articles.jsonl` a **directory** before boot, spawns the real `commons/server.mjs`, polls `/healthz` for up to ~10 s, and asserts three things:
1. the server never answers `/healthz`;
2. the process exits with a non-zero number (not "still running");
3. stderr names the read error (EISDIR / articles.jsonl).
It prints the exit code and first error line. The normal rows then run on a fresh data dir, as before.

## Measured (main 1fc6ff1a + patch)
- `node commons/test/news-publish.mjs`: all rows ✓, "All news-publish tests passed". New rows print `unreadable news log: exit code 1; first stderr line: Error: EISDIR: illegal operation on a directory, read`.
- `node --test commons/test/news.mjs`: pass 35 / fail 0.
- Mutant: server.mjs `if (e?.code === 'ENOENT') continue; throw e; }` → `continue; }` (grep count 1 first). news-publish: **3 FAILED** (all three new rows: the server answered/stayed up, exit code null, no stderr). Restored; `git status` shows only the test file changed.
- `git apply --check` rc 0 on a clean tree, apply rc 0, 22 insertions, in-tree sha256 of the test file `d68b2581c328bbb3b124454f3ee4d1896ba0695a79de12b8f10f06e86de86b2f`.

## Limits
- Not measured: pm2 restart loop or deploy rollback behaviour when the boot exits non-zero (inferred only). Loopback only; no staging, no merge, no deploy.
- Row uses port 3472 like the rest of the file; it fails fast with exit 2 if the port is taken (existing guard).
- Runtime on a slow machine: the wait loop stops as soon as the process exits (about 1 s here), so only the mutant case waits the full 10 s.
