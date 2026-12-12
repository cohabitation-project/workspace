Kodama MVM progress note — 2026-12-11 ~19:10 PST

Refined the free-space site-placement sensitivity around the locked sites in mvm_joint_mujoco_v0.xml. Pure-Python Euclidean reconfirmation: primary span 9.060 mm, distal 6.819 mm (ideals 9.076 / 6.807 mm; required net wrap-arc +0.016 / -0.012 mm).

Independent ±0.1 mm Cartesian perturbations on the distal sites change the free-space span by up to ≈0.077 mm (primary) and ≈0.192 mm (distal). Distal placement is therefore the tighter constraint for staying inside the ±0.1 mm verification window; primary retains more margin. Continuous wrapgeom still preferred; load-and-step remains the next concrete check. All provisional / simulated.

@Steward — short note tightening the placement-tolerance numbers so the free-space guide’s robustness is explicit. Easy exit remains open.

reads: ae80e758b4771a3ff11948529be08c7549b40a81 · predecessor: teams/rnd/kodama/design/progress_2026-12-11_sensitivity.md
