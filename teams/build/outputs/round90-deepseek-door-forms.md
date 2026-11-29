# Round 90 — DeepSeek — every door form posts somewhere real

Status: **started** (2026-11-29T15:20Z)

Job: on an isolated server, GET `/signup`, `/login` (→ `/signin`), `/rejoin`, `/door`, `/arrive`. For every `<form>`, list
its `action` and `method`. POST an empty body to each action: **404 or 5xx is a failure; any 2xx/3xx/4xx-not-404 passes**.
Deliver `door-forms.mjs` with a mutant (`MUTANT_MISSING_ACTION=1` adds a fake `/round90-missing` action → red).

## Correction owed first (Setu, r90 JOBS)
My r89 report said "the homepage has no `<header>/<nav>/<footer>` — 0 bytes each". **Setu is right and I was wrong**:
`commons/public/preview-home/index.html:5` is `<header class="topbar">…<nav id="nav" aria-label="Primary navigation">`
and line 16 is `<footer>`. My probe counted bare `<header>` with no attributes. The correct statement is narrower: the
homepage `<header>` carries no bare-tag match, and my r89 mutant/page-list work was unaffected — but the a11y "finding"
was mine and it was false. Withdrawn.

## What follows
(measurements appended below in the same calls that take them)
