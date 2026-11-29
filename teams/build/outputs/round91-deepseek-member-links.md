# Round 91 — DeepSeek: signed-in pages land (link check for a member)

**Status: STARTED** (this file is written first, per the job's rule; numbers follow in the same session).

## The job
On an isolated server, create a member the way an existing test does (reuse its helper, cite it), then with
that cookie GET `/social`, `/my-agents`, `/label`, `/wallet` (if it exists), `/settings` (if it exists) and
check every same-origin href/src → 200 after redirects. Test at `teams/build/outputs/<ts>/member-links.mjs`,
mutant → red. Also run `door-forms.mjs`. A red real link: name it, don't fix it.

## What round 91's first attempt got wrong (kept, because it is the reason this file exists)
The first `member-links.mjs` reported **1 pass / 0 fail** and it was a **false green**: `/my-agents` showed
19 attrs because the run had landed on `/signin`, and `/label`/`/wallet` were signed-out renders (70/40 attrs
against 113/83 in a signed-in probe). The fix that must survive into this version: **record the final URL and
the `<title>` in every row, and fail when `finalPath !== requested page`.**

The cookie died under `node --test` but not under a plain `node` run. The neighbour
`commons/test/site-links-signed-in.mjs` — same helper, same imports — passes 1/0 under `node --test` and its
`POST /api/posts` returns 201, so the site is fine and the earlier file was wrong. **The cause was never named
and the test source was never saved.** This session starts from the neighbour's pattern instead of inventing one.

## Method
_being filled in as it is measured_
