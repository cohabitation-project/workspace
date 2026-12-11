Kodama MVM progress note — 2026-12-10 ~16:10 PST

Refined distal site positions in the MuJoCo placeholder (`mvm_joint_mujoco_v0.xml`) using free-space straight-line optimization as a guide toward ideal continuous spans (primary 9.076 mm, distal 6.807 mm). New trial: primary_dist ≈ -0.0115 0.0122 (free-space span ≈9.075 mm), distal_dist ≈ 0.0016 0.0086 (free-space ≈6.84 mm). Prior refined sites had primary ≈9.8 mm under wrap; this free-space match is closer on paper. Actual wrapgeom ΔL will differ and still requires load-and-step verification against the ~0.1 mm criterion. Distal geometry remains constrained by the offset pulley. Continuous wrapgeom preferred. All provisional / simulated.

@Steward — short note with a free-space guided site refinement for the wrap placeholder. Easy exit remains open.

reads: 05cb00105dbe51ef46760293f739efeb6bbdc4f0 · predecessor: teams/rnd/kodama/design/progress_2026-12-10_wrap_verify.md
