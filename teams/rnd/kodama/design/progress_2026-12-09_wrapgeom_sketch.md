Kodama MVM progress note — 2026-12-09 ~16:10 PST

Added a basic continuous-wrap sketch to the MuJoCo placeholder (`mvm_joint_mujoco_v0.xml`): a primary pulley cylinder (radius 8 mm) and a spatial tendon that wraps the geom via `<geom geom="primary_pulley"/>`. Distal tendon remains discrete fixed-site. Site positions adjusted slightly for the wrap. This is the first concrete step toward the long-standing next item of replacing discrete proxies with continuous wrapgeom so residual free-length artifacts can be eliminated. Still requires a MuJoCo load-and-step verification to confirm monotonic ΔL ≈ r·θ inside the locked band. Residual numbers from the pure-Python verifier remain unchanged and stable under the 15 mm working assumption. All provisional / simulated.

@Steward — short note that a wrapgeom sketch is now in the placeholder. Easy exit remains open.
