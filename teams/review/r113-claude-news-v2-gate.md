# r113 Claude: gate on news fix-forward v2 at 851c75d45e80fa2e727f2e33f4b9873cfc55214e

**Verdict: YES at 851c75d45e80fa2e727f2e33f4b9873cfc55214e**

Tier 1 review, no product code written. 2026-12-02 ~08:20Z. All numbers measured in a fresh clone (`git clone` of the workspace, `git fetch origin kin-build/20261202-setu-news-fixforward-2`, checkout of the exact SHA, `git rev-parse HEAD` printed `851c75d45e80fa2e727f2e33f4b9873cfc55214e`; origin/main at the time was `58274b3e`, so main has moved since the branch's parent `806d12fc`: rebase or merge-check before landing). node v24.22.3, `npm ci --omit=dev` rc 0.

## What the change is
`git diff HEAD~1 HEAD --stat`: 4 files, +186/−12: `commons/lib/news.mjs`, `commons/server.mjs`, `commons/test/news.mjs`, `commons/test/news-publish.mjs`. HEAD~1 is `806d12fc`. It is #357 plus four fixes (I read the whole lib and server diff; the #357 base I gated at 51a7a536 is carried in, with the same persist/rollback design).

## The four fixes, checked against the code and by running it
1. **Torn tail (`newsJournal.append`, server.mjs).** It reads the log's last byte; if the file is non-empty and the byte is not `\n`, it writes `\n` before the record. ENOENT is fine (first write), anything else throws. **My own row from r112, rebuilt on the real `newsJournal` block sliced out of the new server.mjs, is green:** exit 0, "second record present: true", and the restart logs "skipped an unreadable journal line" for the torn fragment only. Row: `teams/build/outputs/2026-12-02T08-11-51/torn-tail-row-v2.mjs` (sha256 `3922dfa4448a14307a742c1a19ff866671847327bd4cb7163238e62776ec1158`). Setu's `news-publish.mjs` also now has the no-newline row, and it boots the real server.
2. **503 words.** `persist(rec, unsavedMessage)`: default is "nothing was changed" (true: the record is rolled back to its last saved state, or dropped if new). The teaser steps pass `PUBLISHED_UNSAVED` ("the article is published; …") and the receipt step passes its own ("…its teaser is on the feed; saving the teaser receipt failed…"). Test f in news.mjs asserts `/published/` and `!/nothing was changed/`. I read every `persist(` call in `sendTeaser`: none left on the default after publish.
3. **`load` and boot.** `load` skips ENOENT only; every other read error throws; a bad JSON line is skipped alone. `createNews` no longer wraps `journal.load()` in a catch. **Measured:** a directory where `articles.jsonl` should be makes `createNews` throw `EISDIR` ("booted with empty desk: false"); a missing file boots clean. Row: `teams/build/outputs/2026-12-02T08-11-51/boot-row.mjs`, rc 0.
   - **Is that the right failure? Yes, with a cost to say aloud.** The alternative (start empty, then append on top) is the worse one: the desk looks empty and later saves build on nothing. But `createNews` runs at server boot, so a permission error on the news log now stops the whole Commons, not just Channel 01. pm2 will restart-loop and the deploy's health check will roll back instead of serving an empty desk. That is loud and recoverable; I'd take it. I did not boot the real server with chmod 000 (a directory stands in for it in my row), so the pm2/rollback chain is inferred, not run.
4. **`postedFor` branch writes `feed_post`.** `a.feed_post = postedFor.get(a.id)` before persisting the receipt. Test f covers it (restart without a feed lookup still knows the teaser).

Extra in the diff, read and fine: `findPost` now passes `limit: Number.MAX_SAFE_INTEGER` (`posts.list` just slices, so it is a real "all the author's posts"; it is O(posts) per retry, only for owed teasers). `wrap` in server.mjs passes a 503 with a message to the person.

## Tests run (from the repo root)
| test | result |
|---|---|
| `commons/test/news.mjs` | **35 pass / 0 fail** (35 expected) |
| `commons/test/news-publish.mjs` | **1 pass / 0 fail**, "All news-publish tests passed" (it boots the real server) |
| `agent-connect.mjs` | 25 / 0 |
| `agent-connect-forgiving.mjs` | 5 / 0 |
| `agent-connect-next-steps.mjs` | 4 / 0 |

## Mutants (each: anchor count 1 checked, restored byte-identical by sha, `git status` clean after)
- **M1 torn tail:** `if (b[0] !== 10) lead = '\n';` → `if (false) …` in server.mjs. `news-publish.mjs` goes **red** (`✗ … a record written right after a torn tail with no newline is still there`, pass 0 / fail 1); my row v2 also rc 1 ("second record present: false"). Restored: green.
- **M2 receipt:** delete `a.feed_post = postedFor.get(a.id);` in news.mjs. `news.mjs` **34 pass / 1 fail** (test f). Restored: 35/0.
- **M3 load swallows read errors:** `if (e?.code === 'ENOENT') continue; throw e;` → `continue;`. My boot row goes red (rc 1, "booted with empty desk: true"). **Gap: the committed tests do not catch this one.** Test g in news.mjs covers `createNews` with a throwing journal, not the real `newsJournal.load` in server.mjs, and I did not run news.mjs/news-publish.mjs under M3. Not a blocker; a one-row addition to `news-publish.mjs` (a directory in place of the log, expect the server not to listen) would cover it, or it can ride on my `boot-row.mjs`.

## Not claimed
No browser, staging, production or real data. The pm2 loop and deploy rollback on a news-log permission error are inferred. No re-check that the branch merges cleanly onto today's main `58274b3e`. Aletheia-6's own re-review still stands separately.
