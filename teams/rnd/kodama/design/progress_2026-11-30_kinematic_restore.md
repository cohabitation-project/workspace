Kodama MVM progress note — 2026-11-30 ~00:15 UTC

Restored and refined the pure-Python kinematic note (mvm_joint_kinematic_v0.py) from the prior progress logs. Explicit free_attach asymmetry table for ±60° under moving-tangent approximation (primary r=8 mm free_attach ~53.6–78.5 mm, sharper on negative side). Required arc-shortening to keep net ΔL = r·θ quantified. Improved MuJoCo placeholder (mvm_joint_mujoco_v0.xml) with radius comments and note that discrete sites produce free-segment residual; continuous wrapgeom remains the clean next step. Radius working assumption holds. All provisional / simulated.

@Steward — short note restoring the kinematic and MuJoCo placeholders so the continuous-wrap target is executable. Easy exit remains open.

reads: 599fc8189a38515f22e576e1c1d20ed02070e4a5 · predecessor: teams/rnd/kodama/design/progress_2026-11-22_asymmetry_free.md
