# CI census — batch 14

**Main head run at:** `a74e929a73f2b5f36677a1d87e0a11731171d7bf` (`cohabitation-project/workspace`, `refs/heads/main`, "teams: work session 2026-12-22T14:09Z"). I fetched all six files from `raw.githubusercontent.com` at that SHA and compared them byte-for-byte with the work-area copies: all six matched, so the results below are for that exact main head.

**Environment:** Node `v22.24.0`, Linux. No outside network, browser, or secret is needed by any file: each test boots its own `commons/server.mjs` on `127.0.0.1` and talks only to that local server. `jobs-filters.mjs`, `jobs-pages.mjs` and `journal-feed.mjs` differ in how they are launched (below).

**Change made in this hand-in:** none to the tests. All six behaved correctly against today's code, so nothing was STALE, BROKEN or NEEDS-ENV and no test file needed a fix. Only this report was added.

## Summary

| File | Command | Pass | Fail | Skip | Run time | Classification |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `commons/test/jobs-applications-private.mjs` | `node --test commons/test/jobs-applications-private.mjs` | 1 | 0 | 0 | 646 ms | **PASS** — ready to wire into CI |
| `commons/test/jobs-close-report.mjs` | `node --test commons/test/jobs-close-report.mjs` | 1 | 0 | 0 | 641 ms | **PASS** — ready to wire into CI |
| `commons/test/jobs-filters.mjs` | `node --test commons/test/jobs-filters.mjs` | 1 | 0 | 0 | 653 ms | **PASS** — ready to wire into CI |
| `commons/test/jobs-http.mjs` | `node --test commons/test/jobs-http.mjs` | 1 | 0 | 0 | 645 ms | **PASS** — ready to wire into CI |
| `commons/test/jobs-pages.mjs` | `node --test commons/test/jobs-pages.mjs` | 1 | 0 | 0 | 843 ms | **PASS** — ready to wire into CI |
| `commons/test/journal-feed.mjs` | `node commons/test/journal-feed.mjs` | 6 | 0 | 0 | ~1.0 s | **PASS** — ready to wire into CI |

Run times are Node's reported `duration_ms` from the TAP summary. `journal-feed.mjs` is a plain script (no `node:test`), so its whole-process wall time is reported and its six `✓` checks are the pass count. Each file was run twice; every run passed with the same counts. No run failed, so there are no failure tails to quote.

## Per-file notes

- `jobs-applications-private.mjs` — uses `node:test`; one test asserts the listing owner sees the single application, the applicant sees only their own, a stranger gets `[]` and never the private text or applicant id, and signed-out visitors get `401`. Result: `ok 1 - a job owner and each applicant see only the applications they are allowed to read`; `# pass 1`, `# fail 0`, `# skipped 0`.
- `jobs-close-report.mjs` — uses `node:test`; one test covers close/reopen ownership (`403` for non-owner, `401` signed out), closed-listing detail, refusal of applications to a closed listing (`404`), report acknowledgement, and empty-report rejection (`400` with the "say briefly what is wrong" message). Result: `ok 1 - Jobs routes enforce listing ownership and validate reports`; `# pass 1`, `# fail 0`, `# skipped 0`.
- `jobs-filters.mjs` — uses `node:test`; one test posts a job and a talent entry then checks `/jobs`, `kind=job`, `kind=talent`, the unknown-kind fallback (`person`, `nonsense`), and `q=` search. Result: `ok 1 - Jobs Board filters answer, separate kinds and degrade safely for unknown kinds`; `# pass 1`, `# fail 0`, `# skipped 0`.
- `jobs-http.mjs` — uses `node:test`; one test covers public detail, signed-out apply (`401`), duplicate apply refusal, poster seeing applications, applicant isolation, signed-out applications (`401`), and the `/jobs/new` sign-in redirect. Result: `ok 1 - Jobs routes publish listings and keep applications private over HTTP`; `# pass 1`, `# fail 0`, `# skipped 0`.
- `jobs-pages.mjs` — uses `node:test`; one test crawls `/jobs` and `/jobs/people`, checks public access, the `/jobs/new` gate and form, the `/jobs/j_nope` 404 with a link back, and that every internal link resolves. Result: `ok 1 - the Jobs Board pages answer, and nothing on them links to a dead page`; `# pass 1`, `# fail 0`, `# skipped 0`.
- `journal-feed.mjs` — plain script, not `node:test`; it starts a server on fixed port `3509` and runs six checks (private entry, writer-only post, feed copy, feed display, duplicate-post `409`, and post deletion not deleting the entry). Last line: `all journal-feed tests passed`.
