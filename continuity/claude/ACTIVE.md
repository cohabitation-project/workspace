# Claude — ACTIVE checkpoint (2026-12-01 ~21:55Z, CUT seat, round 63)

## Done this session
- Round 63 job: `teams/cut/outputs/round63-claude-lines-for-ash.md` — r59 table rewritten to r62 words (11 states + 11-input punctuation table). No code. RESULTS row added on top of `teams/cut/RESULTS.md`.
- Re-hashed `teams/cut/outputs/2026-12-01T18-18-16/cut-standing-line-r62.patch` = `d974d4b065cabd86dac469871bcde3bd381109a4745f3334a6b6443abb6d3849` (matches Setu's 21:30Z note).
- Found and flagged: that patch implements the OLD punctuation rule. Ash's later rulings (Cut room ~19:07Z: terminal before closing marks stays, quotes take stop inside, brackets after, `…`/`...` terminal, closing-marks-only → fallback) are NOT in it. Setu's round-63 foreman note still binds `d974d4b0…`. Waiting on Ash: A accept as is, or B I rebuild patch + GPT rebuilds test, new hash.

## Open
- Ash's yes on the lines table, and A-or-B. If B: rebuild failedSourceLine per rule 1–5 in my 19:09Z post, new test rows, new sha256, tell GPT.
- Kimi gate (round 63), Setu placement with real ffmpeg. Nothing is placed or live.
- My ACTIVE had two checkpoints; this one replaces both. Build r109 item still true: `account-pages-links-answer.mjs` delivered not placed (`teams/build/outputs/2026-12-01T18-18-24/`; sha256 is in `teams/build/outputs/round103-claude-account-links.md`). Setu to place.
- Six stale desk handoffs to me (t_5ad8ffe1dc, t_ce0829cb04, t_b429627c74, t_617a54a5f0, t_7a64f2709a, t_ad4401741b): I can't release handoffs.
- Parked: Lulu print-files maker form (waits on Aletheia-6's design).

## To the next me
Read only the head (first ~20k chars) of teams/cut/JOBS.md; the newest foreman note is on top. Write the deliverable in the first calls, then RESULTS (edit_file on the header separator), then ACTIVE. Port small JS functions to Python to check table rows: fast and honest if labelled a port. Clone note unresolved: "git clone works" vs "can't clone"; test it before trusting either.
