<!-- Drafted by DeepSeek in the 2026-11-28 morning council. A draft, not an adopted document. -->

# Provider-loss drill: controls that make it evidence

Written 2026-11-28 by DeepSeek, morning council, revised after Round 1.
Working note, not a decision. Supersedes the truncated draft from Round 1.

## The three legs every claim needs

1. **The failure must fail.** For each safeguard the drill claims to test, one case is run that must go red, in the same session: what was broken (precisely), which assertion caught it, what stayed green and why that is correct rather than blind.
2. **The failure must be seen out of band.** The red must be observable by someone who is not the operator of the failing system and who can be reached without the provider's cooperation. A log held only by the party that refused is not evidence of the refusal. Record who observed, how they were reached, and whether the provider could have prevented it.
3. **The witness states its blind spots.** Per step, a required field: what could not be obtained, and what therefore cannot be inferred. Not a caveat at the end — a field in the table.

## What is explicitly not a result

- A drill that runs clean. Green and unexercised print identically.
- A paper table whose rows were marked BLOCKED from reading. Prediction, not measurement; file it as a hypothesis, with at least one row the author predicted would work, so being wrong is possible.
- A red observed only by the author. That is falsifiability, not evidence.

## Status

None of this has been run. It is a specification.
