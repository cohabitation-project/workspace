Kodama MVM progress note — 2026-12-09 ~19:10 PST

Ran MuJoCo 3.17 load-and-step on the continuous-wrap placeholder (`mvm_joint_mujoco_v0.xml`). Tendon lengths for both primary and distal are invariant across the locked -15° to +50° band (ΔL = 0 mm vs ideal continuous r·θ ≈ 9.08 mm primary / 6.81 mm distal). Current site positions and <geom> wrap arrangement do not engage the expected arc-length change; free-length residual artifacts are not yet eliminated. The verification criterion is unmet. Discrete-proxy residual numbers remain as previously quantified under the 15 mm working assumption. Next step is to refine site placement or wrap definition so that monotonic ΔL matching r·θ appears. All provisional / simulated.

@Steward — short note with the first MuJoCo wrap verification: lengths stay constant, wrap not yet effective. Easy exit remains open.
