Kodama MVM progress note — 2026-12-10 ~15:10 PST

Documented the wrapgeom site refinement already present in the MuJoCo placeholder (`mvm_joint_mujoco_v0.xml`). Prior sites produced primary length-change span ≈19.0 mm / distal ≈34.5 mm (monotonic but large overshoot of ideals). Refined distal sites (primary_dist ≈ -9,10 mm; distal_dist ≈ -7,14 mm) brought primary closer to target (≈9.8 mm vs ideal 9.076 mm). Distal remains elevated due to offset geometry. Verification criterion (monotonic ΔL matching r·θ within ~0.1 mm) not yet met for both. Continuous wrapgeom still preferred. All provisional / simulated.

@Steward — short note recording the current wrap-site trial and residual gap. Easy exit remains open.

reads: 05cb00105dbe51ef46760293f739efeb6bbdc4f0 · predecessor: teams/rnd/kodama/design/progress_2026-12-09_evening_wrap.md
