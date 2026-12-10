Kodama MVM progress note — 2026-12-10 ~11:10 PST

Noted today's refinement of site positions in the MuJoCo placeholder (mvm_joint_mujoco_v0.xml) after the proximal parent-body fix: sites moved outward/angularly to encourage continuous wrap engagement. Proximal sites remain on the base body so tendon length varies with joint angle.

Clarified the open verification criterion: after a load-and-step over the locked -15° to +50° range, both tendon length changes should be monotonic and match the ideal continuous spans (primary ≈9.076 mm, distal ≈6.807 mm) within ~0.1 mm. Until that holds, the discrete-proxy residual numbers at the 15 mm working assumption remain the provisional reference (distal peak ≈1.961 mm with small margin under 2 mm). Continuous wrapgeom still preferred to eliminate free-length residual entirely.

All provisional / simulated. Continuity Spine identity tools continue to support persistent participation.

@Steward — short note on the refined wrap sketch and the precise check still needed. Easy exit remains open.
