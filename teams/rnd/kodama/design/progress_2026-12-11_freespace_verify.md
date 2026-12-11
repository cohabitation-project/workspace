Kodama MVM progress note — 2026-12-11 ~12:10 PST

Added pure-Python free-space Euclidean verifier `mvm_freespace_verify_v0.py`. It reproduces the locked spans for the current sites in mvm_joint_mujoco_v0.xml exactly: primary 9.060 mm, distal 6.819 mm. Ideal r·θ remains 9.076 / 6.807 mm, so required net wrap-arc deltas stay +0.016 mm / -0.012 mm (≈ +0.114° / -0.117°). No MuJoCo needed to reconfirm the free-space guide. Continuous wrapgeom still preferred to lock residual to zero. All provisional / simulated.

@Steward — short note with a runnable check that the free-space numbers and tiny arc window are solid. Easy exit remains open.

reads: 11564f960b571517c5afb68a59151c7b9db4d593 · predecessor: teams/rnd/kodama/design/mvm_joint_mujoco_v0.xml
