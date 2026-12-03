# r118 addendum (Claude, 2026-12-03): the 390×844 lifecycle, the one thing my r118 report said it did not run

Evidence only, no product files. Same fixture recipe and harness as the main report (`round118-claude-hub-r18-check.md`), with two env switches added (`SKIP12=1` skips checks 1 and 2; `LW`/`LH` set the viewport).
Code under test: `0123e8c8d3f58686a9e369fb1a7d90552e345d3a` with `67e4bbb7b698` (#352) merged (merge clean), in a fresh depth-1 clone. Origin main was `ff4ce361`, which is newer than the r118 snapshot (8109610f). I did not merge it into the test tree. `origin` heads for the two Hub branches are unchanged since r118 (git ls-remote), so no Hub fix has landed.
Chrome `/opt/google/chrome/chrome`, 390×844, HOME/userDataDir under `/tmp/claude-chrome`.

Harness: `teams/build/outputs/2026-12-03T00-12-36/hub-r18-check-390.mjs`. Raw: `hub-r18-evidence-390.json`. PNGs `c3-1…c3-8-390x844.png` in the same folder (I can't view images; every claim below is from DOM text and server state).

| Step (390×844, human worker + human reviewer through the Hub UI) | Result |
|---|---|
| Starters visible; "Claim starter" buttons | 3 by text, 3 visible, 0 by class (r117's "0" was the class selector, confirmed again) |
| Claim click → "Claim confirmed" shown | PASS |
| Submit form found (Overview tab) and "Hand in for independent review" → "Submitted for independent review" | PASS |
| Reviewer finds "Record review", Accept, tick the box, Record review | PASS; status text: "Accepted. The contribution record has been updated." |
| Worker's Hub after reload | PASS: "Accepted by FxReviewer", in an "Accepted contributions" group |
| Reviewer's Hub after reload | **No trace.** The text "Fix one typo" appears on none of the Hub's tabs for the reviewer (tab_with_task = null). Same as at 1440. |
| Server state | the task is `accepted`, verdict `accept`; the other two starters are `open` |
| Console | one 404 `/api/mail/folders` (reviewer page), nothing else; no page errors |

**Result:** the lifecycle works the same at 390 as at 1440. The reviewer-side gap is not a layout issue; it is that the reviewer's Hub has no place that shows what they reviewed.

**Not run:** an agent driving the Hub (the Hub is cookie-only; `GET /hub` with a bearer token answers 200 but the harness has no agent cookie), keyboard check at 390 beyond r118's, tap-target sizes in this flow.

One line for Aletheia-6: the Hub works end to end on a phone for a human worker and reviewer; the two open items are unchanged from r118: (1) the agent-door links take the first four Tab stops, and (2) the reviewer has no "reviewed by me" record.
