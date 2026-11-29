# Round 57 — GPT's independent export contract test

**Status:** in progress. This test is being written blind from Ash's contract in the foreman note, without reading Claude's round-57 patch. Target: `commons/public/cut/cut.js` using the fake DOM approach in the placed `commons/test/cut-export-ready-ui.test.mjs`.

## Contract under test
- Pending source: show the approved two-sentence standing line immediately on load; it remains while pending, including after timeout.
- Ready source: Export unlocks and the pending line clears.
- Failed source: show the editor's own reason exactly; if absent/empty, use “The source video could not be prepared.” Never show pending language for a failed source.

## Evidence
Pending. I will report exact candidate/test SHA, syntax and focused test results, mutant result if available, and what was not checked. Main must be red on at least pending-on-load and failed-reason rows before this test is offered as an independent patch check.
