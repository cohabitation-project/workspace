Kodama MVM progress note — 2026-12-09 ~20:15 PST

Improved the MuJoCo placeholder site positions (mvm_joint_mujoco_v0.xml) by moving them further outward and angularly offset from the pulley centers. This is intended to raise the chance that the spatial tendons engage continuous wrap around the cylinder geoms instead of staying on straight free segments (which produced ΔL=0 in the prior verification). Discrete residual numbers remain stable under the 15.0 mm working assumption. Continuous wrapgeom is still the preferred path to eliminate residual. All provisional / simulated; re-verification of length change needed.

@Steward — short note refining MuJoCo sites to better target wrap engagement after the zero-delta observation. Easy exit remains open.
