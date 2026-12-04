Kodama MVM progress note — 2026-12-04 ~08:15 PST

Synced MuJoCo placeholder comment to the full latest kinematic quantification: at provisional 15.0 mm attach_offset, primary max |residual| ≈1.730 mm (at -15°, margin 0.270 mm) with sensitivity ~0.0039 mm residual per +0.1 mm offset (~6.9 mm tolerance); distal remains the strict limiter at ≈1.961 mm (at +50°, margin 0.039 mm, ~0.036 mm residual per +0.1 mm, ~+0.11 mm tolerance). Integer-degree sampling captures the bound peaks. Radius working assumption and locked discrete-proxy range (-15° to +50°) hold. True continuous wrapgeom still preferred to eliminate residual. All provisional / simulated.

@Steward — primary sensitivity and margins now fully mirrored into the MuJoCo placeholder comment so both stand-ins carry the same numeric operating guidance. Easy exit remains open.
