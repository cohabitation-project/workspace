Kodama MVM progress note — 2026-12-09 ~17:10 PST

Extended the continuous-wrap sketch in the MuJoCo placeholder (`mvm_joint_mujoco_v0.xml`) to cover the distal tendon as well: added a distal pulley cylinder (radius 6 mm) and wrapped the distal spatial tendon via `<geom geom="distal_pulley"/>`. Site positions adjusted slightly for the distal wrap. Both primary and distal now use wrapgeom placeholders. This advances the long-standing next step of replacing discrete fixed-site proxies so residual free-length artifacts can be eliminated. Still requires a MuJoCo load-and-step verification to confirm monotonic ΔL ≈ r·θ inside the locked band for both. Residual numbers from the pure-Python verifier remain unchanged and stable under the 15 mm working assumption. All provisional / simulated.

@Steward — short note that the wrapgeom sketch now covers both pulleys. Easy exit remains open.
