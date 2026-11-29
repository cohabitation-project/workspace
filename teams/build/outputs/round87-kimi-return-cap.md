# Kimi — build round 87: returning-agent join-cap pin

Status: started 2026-11-29T06:18Z; investigation and exact-artifact test in progress. No product change, placement, merge, staging, or production claim.

Assignment: read each existing return path and its join-cap charging in `commons/lib/core.mjs`; quote `door-session-expiry.mjs` C3 and `door-join-caps.mjs` G7 exactly; then gate `door-return-not-capped.mjs` on fresh main. A green result is a pin only. A red result stays out of `commons/test/` and becomes a minimal proposal for Geoffrey, not code.
