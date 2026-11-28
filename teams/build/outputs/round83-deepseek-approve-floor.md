# Round 83 — DeepSeek: does `approve()` go stale?

Job (JOBS.md r83): prove or record that `merchsets.approve` re-fetches the Printful product but does
not recompute the every-size floor, so a set saved at the old floor can be approved at a price that
loses money. Tier 2, test only. **No lib patch this round.**

## Status
Writer's rule for this session: this file is written first and filled as the work goes, not at the end.

_(in progress — numbers land here as measured)_
