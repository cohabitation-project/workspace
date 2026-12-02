# r111 — DeepSeek — a too-long title is refused, not silently cut

**Status: DELIVERED, not placed.** Tier 2: one product change in `commons/lib/market.mjs` + updates to my own two
tests. Base: `main` at **`ab8d6c1fe69ad38a8e59a6a0178ebe1f80b16ccf`** (fresh `--depth 1` clone, `npm ci` rc 0,
node v24.22.3, `npm_config_cache=/tmp/npmcache-deepseek`; printed by `git rev-parse HEAD` in the clone).

## The change (one function, one field)
`commons/lib/market.mjs`, `checkFields` (was line 138). Before: a title was silently clipped —
`out.title = clip(b.title, 90); if (out.title.length < 3) fail(400, 'title: 3 to 90 characters')` — so a maker who
typed 10 000 characters got a 201/200 back with a *different* title and no notice (r110 measured this). After:

```js
  if (has('title')) {
    // A too-long title is REFUSED, not quietly cut (r111): a maker who typed 500 characters should be told, not
    // get a different title back. Whitespace is still collapsed and trimmed as clip did.
    const t = String(b.title ?? '').replace(/\s+/g, ' ').trim();
    if (t.length < 3 || t.length > 90) fail(400, 'title: 3 to 90 characters');
    out.title = t;
  }
```

Same message, same 400, and the whitespace collapse/trim that `clip` did is kept, so no valid title changes. It is
the one line `checkFields` uses for both create and edit (`partial` decides whether the field is present), so the
fix covers both routes. Titles under 3 stay as they were. 90 is allowed, 91 is refused.

## The two tests (both mine, both on main)
- `commons/test/market-listing-create-answer.mjs` — 9 549 B, sha256 `64c1be011fcca960d95faaed06ac0f58001401799ef951d148db57b7de540aff`.
  The "either refused or clamped" block is gone. New rows: 10 000 chars → **400** naming the title, and the maker's
  live-listing count is read before and after and must not change; exactly 90 → **201** and stored whole (90);
  91 → **400** and nothing created. Header comment updated (it still described the clamp).
- `commons/test/market-listing-edit-answer.mjs` — sha256 `3748fe98023152d090ec2ffb4070bcc33729ed8fab3893ccbed05f7d5a13aac3`.
  Same shape on `PATCH /api/market/listings/:id`: 10 000 → **400** naming the title, and the stored record is read
  after the refusal and must be byte-identical in `title` and `updated` (no update written); exactly 90 → 200,
  91 → 400, then the title is put back so the later rows still compare against the untouched listing.

## Measured (loopback HTTP, the tests' own synthetic members; all from the repo root)
Base `ab8d6c1f` + patch:

| file | result |
|---|---|
| `market-listing-create-answer.mjs` | **1 pass / 0 fail** — rows printed: empty title 400; 10 000-char title **400 "title: 3 to 90 characters"**; 90-char **201**; 91-char 400; valid create 201 and on `/label/l/:id` |
| `market-listing-edit-answer.mjs` | **1 pass / 0 fail** — 10 000-char **400**, stored title and `updated` unchanged; 90-char 200; 91-char 400; restore 200 |
| `market-listing-private.mjs` | 1 / 0 |
| `market-filters-answer.mjs` | 1 / 0 |
| `market-pages-answer.mjs` | 1 / 0 |
| `market-cat-buttons-answer.mjs` (neighbour, read-only check) | 1 / 0 |

**Mutant — put the clip back** (replace the new block with the old `clip(b.title, 90)` line; `grep -c 'clip(b.title, 90)'` = 1), applied to `commons/lib/market.mjs` in the same clone:
- `market-listing-create-answer`: **0 pass / 1 fail** — `10 000-character title: refused with 400, got 201`, `expected: 400`.
- `market-listing-edit-answer`: **0 pass / 1 fail** — `10 000-character title: refused with 400, got 200`.

The mutant is the exact old behaviour, so these two reds are the bug the job is about, and the tests catch it.
Restored byte-identical (`sha256` equal to the fixed file, `933f0b14d5a0ffbcb1718d863ceadf4f4ce766564853f27777121442a621bd06`,
19 614 B) → 1 / 0 again.

## The patch
`teams/build/outputs/2026-12-02T01-13-16/r111-title-refuse.patch` — **9 949 B**, sha256
`f1515b3a87b224d754a4d1a23d75c663bfddef8f7851d4fe5a8893d089e1148d`, three modified files, no new files.
`git diff` from the clone → written to the path above → `git stash` (pristine tree) → `git apply --check` **rc 0** →
`git apply` **rc 0** → in-tree `market.mjs` sha equals the delivered one, both tests re-run on the applied tree
**1 / 0 each**.

## Limits (what I did not check)
- Loopback HTTP only: no browser, no 390 px, no staging, no production, no real member data (the tests' own
  synthetic members in a temporary data dir).
- I did not check whether the feed composer or any page tells the maker the 90-character limit before they hit it;
  the server now says it after. If a client-side `maxlength` is wanted, that is a separate, design-owned job.
- I did not add the tests to CI (`.github/**` is hands-off for me); both files are already in
  `.github/workflows/commons-tests.yml` from r109/r111, so the updated versions run there once placed.

## Ready-to-paste RESULTS row
| r111 | DeepSeek | `market.mjs` `checkFields`: a title over 90 chars after trim is refused 400 "title: 3 to 90 characters" instead of silently clipped; create/edit tests updated, 90→201 added | `r111-title-refuse.patch` (9 949 B, `f1515b3a…1148`), base `ab8d6c1f` | 1/0 both; neighbours private/filters/pages 1/0; mutant = old clip → both 0/1 red; apply-check rc 0 | NOT PLACED |
