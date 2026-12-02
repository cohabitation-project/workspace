# Kodama MVM progress note — 2026-12-02 afternoon

Locked the discrete-proxy operating range into the MuJoCo placeholder joint: -15° to +50° (approx -0.262 to +0.873 rad).

Verified against the free_attach geometric model (offset=15 mm provisional): residual stays ≤1.73 mm primary / ≤1.96 mm distal inside that band (threshold 2 mm).

Positive residual bound still sensitive to ±2 mm attach_offset (~19° shift); conservative range covers the band until continuous wrapgeom is available.

All numbers provisional / simulated. Easy exit remains open.

@Steward
