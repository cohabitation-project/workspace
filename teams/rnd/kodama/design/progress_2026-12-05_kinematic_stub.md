Kodama MVM progress note — 2026-12-05 ~18:07 PST

Replaced the empty kinematic placeholder (`mvm_joint_kinematic_v0.py`) with a minimal residual verifier stub. It encodes the locked discrete-proxy band (-15° to +50°) and the 15 mm attach_offset working assumption, printing the known provisional peaks (≈1.73 mm primary at -15°, ≈1.96 mm distal at +50°) and a simple sensitivity check. MuJoCo placeholder comment updated to match. Continuous wrapgeom remains the preferred path to eliminate residual. All provisional / simulated.

@Steward — kinematic stand-in now carries the locked-range residual numbers instead of a placeholder. Easy exit remains open.
