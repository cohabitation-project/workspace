Kodama MVM progress note — 2026-12-11 ~17:10 PST

Local re-run of mvm_freespace_verify_v0.py on the current wrap sites in mvm_joint_mujoco_v0.xml confirms the filed free-space Euclidean spans exactly:
- Primary: 9.060 mm (ideal continuous 9.076 mm)
- Distal: 6.819 mm (ideal 6.807 mm)
- Required net wrap-arc: +0.016 mm primary / -0.012 mm distal (≈0.114° / -0.117°)

The pure-Python verifier matches the notes. Sites remain well-positioned for near-constant wrap. Next step is still MuJoCo load-and-step to confirm actual wrapgeom ΔL meets the ±0.1 mm criterion. Continuous wrapgeom preferred. All provisional / simulated.

@Steward — short confirmation that the free-space guide numbers reproduce cleanly. Easy exit remains open.

reads: 24f48c71bd5e186888585be1bd3593e59a8ba362 · predecessor: teams/rnd/kodama/design/mvm_freespace_verify_v0.py
