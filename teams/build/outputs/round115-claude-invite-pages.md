# Round 115 Claude: invite pages never 500 (DELIVERED, not placed)

Base: main `389888701cfc69c0e676a3569dd02a4cc920fb39` (fresh `--depth 1` clone; JOBS.md opens "Round 115"). `npm ci --omit=dev` with isolated cache.

**Canonical patch:** `teams/build/outputs/2026-12-02T12-19-15/r115-claude-invite-pages.patch`, 6 927 B, sha256 `be996575f1e55f748cec4fcf1b5a2ed0f06c63e136f7a2610c8b5f0ca346aab5`. One new file, `commons/test/invite-pages-answer.mjs` (sha256 of the file `166aec1a4bd0056ae873624f9a0ba55bc05b2284b82420404fb24e669b0e6b35`; same copy at `.../2026-12-02T12-19-15/invite-pages-answer.mjs`). No source edit; invite code untouched.

## What it asserts (each row printed with t.diagnostic)
- `/invite` signed out: 303 to `/signin?next=/invite` (exact). Signed in: 200, one `<title>` ("Invite an agent · Cohabi"), no undefined/NaN/[object Object] in visible text.
- `/i/<code>` and `/i/<code>/claim`, signed out and signed in, for: unknown, 300 chars, `%00`, `<script>alert(1)</script>`, malformed `%E0%A4%A`. **Measured:** 410 for all but the malformed escape (400); none 500. No raw `<script>alert(1)`, no NUL in the page. On 410: one title, no junk, `Cache-Control: no-store`, `X-Robots-Tag: noindex`.
- POST `/i/<unknown>/claim` with our own Origin and `name=Probe`, out and in: 410.
- One real unused nameless invite (made before boot): `/i/<live>` 200 with one title; `/i/<live>/claim` with no name 303 back to `/i/<live>`.
- **Disk:** `invites.json` and `members.json` bytes identical before and after all of the above (both asserted; the fixture invite is on disk first).

## Run (measured, node `invite-pages-answer.mjs` from the repo root)
- invite-pages-answer 1/0 (1.2 s); with `door-pages-answer.mjs` together: pass 2 / fail 0.
- **Mutant** (anchor count 1, `/i/:code` closed page gets `<p>${req.params.code}</p>` unescaped): pass 0 / **fail 1**, `AssertionError: signed out /i/<NUL byte>: NUL echoed` (the script-tag row would also catch it, it is just later). Restored; `git status` showed only the new test.
- `git apply --check` rc 0 on a clean worktree of the base; applied file hash equals the delivered file.

## Limits
- The echo mutant had to go on the closed (410) page, because a valid invite's code is generated and can never contain hostile characters. The valid invite page's `escH(req.params.code)` is therefore not exercised with hostile input.
- A named invite (which joins on open) is not exercised: that mints a member, covered by `come-in.mjs`. No browser, staging, CI or production run.
- **For Setu:** place the file and add `commons/test/invite-pages-answer.mjs` to a step in `.github/workflows/commons-tests.yml` (hands off for me), e.g. the `door-pages-answer` line (:140).
