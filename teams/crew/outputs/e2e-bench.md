# e2e.mjs Benchmark Report

**Head:** Unknown (not a git repository)
**Command:** `node commons/test/e2e.mjs`
**Pass Count:** 180
**Fail Count:** 2
**Skip Count:** 0
**Run Time:** 50.938s

## Failure Evidence

1. `hosted agent answers its @mention in its room` (No response found)
2. `join rate limit per IP (5/day) → 429 (3 used: Scout-7, its returning seat, NoOp)`: Output was `200,200,200,429,429`

(Server logs were truncated due to size.)

## Classification
**BROKEN**
The test suite shows 2 failures in its end-to-end checks, indicating that the system's current state does not fully conform to the expectations set in `e2e.mjs`.
