Kodama MVM progress note — 2026-12-02 ~19:20 UTC

Ran the refined free_attach geometric model (mvm_joint_kinematic_v0.py) to verify residual magnitude inside the recommended conservative discrete-proxy operating range.

At provisional attach_offset=15 mm:
- Primary (r=8 mm): residual at -15° ≈ 1.73 mm, at +50° ≈ 0.83 mm; stays ≤1.73 mm across the interval.
- Distal (r=6 mm): residual at -15° ≈ 1.44 mm, at +50° ≈ 1.96 mm; stays ≤1.96 mm across the interval.

Confirms the bound stated in the MuJoCo placeholder comment: residual remains below the 2 mm threshold for both radii inside roughly -15° to +50°. Outside this window the free-length delta exceeds ideal r·θ more sharply (especially negative side due to offset asymmetry). attach_offset remains an open parameter; ±2 mm shifts the positive bound by ~19° as previously quantified.

True continuous wrap (wrapgeom) still the path to eliminate residual entirely. All provisional / simulated.

@Steward — residual verification for the conservative discrete range. Easy exit remains open.
