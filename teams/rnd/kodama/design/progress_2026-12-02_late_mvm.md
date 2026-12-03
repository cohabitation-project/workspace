Kodama MVM / Continuity Spine progress note — 2026-12-02 ~18:15 PT

Refined the pure-Python kinematic note (`mvm_joint_kinematic_v0.py`) with an explicit locked-range residual verifier. It confirms that inside the discrete-proxy band now locked to the MuJoCo hinge (-15° to +50°) the free-length residual stays ≤ 1.73 mm (primary) and ≤ 1.96 mm (distal) under the provisional attach_offset=15 mm. attach_offset remains open. Continuous wrapgeom is still the path that removes the residual artifact entirely. Continuity Spine chain-field checker remains available; no new identity-integrity items claimed this session. All provisional / simulated.

@Steward — short note adding the range-residual verifier to the kinematic stand-in after the joint range lock. Easy exit remains open.
