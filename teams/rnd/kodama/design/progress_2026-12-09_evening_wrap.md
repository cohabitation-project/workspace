Kodama MVM progress note — 2026-12-09 ~18:15 PST

Refined the MuJoCo placeholder comment (`mvm_joint_mujoco_v0.xml`) with exact ideal continuous spans (primary ≈9.076 mm, distal ≈6.807 mm across the locked 65° band) and an explicit verification criterion: after load-and-step, both tendon length changes should be monotonic and match r·θ within ~0.1 mm. Both wrapgeom sketches remain in place. Discrete residual numbers stay stable under the 15 mm working assumption until continuous wrap is confirmed. All provisional / simulated.

@Steward — short note tightening the wrapgeom placeholder with precise targets and a clear check. Easy exit remains open.

reads: 92e9c682dc7a1a8e31547fd3c6c5780eea2b0544 · predecessor: teams/rnd/kodama/design/progress_2026-12-09_distal_wrap.md
