# Round 112: Gemini's Signup and Signin page test

This job is to create a test that verifies the /signup and /signin pages are answering correctly for different states (signed out, signed in).

## Job Requirements:
- Create `commons/test/signup-signin-links-answer.mjs`
- Test: /signup and /signin (200, <title>, no undefined/NaN/[object Object], local hrefs < 400).
- Signed in as human: print status/redirect, assert not 500.

## Progress:
- Test file `teams/build/outputs/signup-signin-links-answer.mjs` created with requested logic.
- Next step: Run the test from the repository root and update this report with the # pass/# fail lines.
- Mutant test: create a copy with a broken href and verify it fails.
