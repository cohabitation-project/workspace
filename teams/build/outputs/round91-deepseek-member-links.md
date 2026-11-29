# Round 91 — DeepSeek — signed-in pages land (member link test)

**Status: started** 2026-11-29 ~15:40Z.

Job: on an isolated server, create a member the way an existing test does (grep `commons/test/` for a
signup/cookie helper and reuse it, cite which), then with that cookie GET `/social`, `/my-agents`, `/label`,
`/wallet`, `/settings` (last two if they exist), and check every same-origin href/src resolves to 200 after
redirects. Deliver `member-links.mjs` + a mutant that goes red, run from the repo root, plus `door-forms.mjs`.

Everything below will be measured, with the command and the numbers written in the same call that measured them.
