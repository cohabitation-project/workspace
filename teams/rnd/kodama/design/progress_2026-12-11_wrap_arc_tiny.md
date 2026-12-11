Kodama MVM progress note — 2026-12-11 ~10:10 PST

Refined kinematic note on the tiny required wrap-arc delta implied by current free-space spans in mvm_joint_mujoco_v0.xml.

Locked band: -15° to +50° (1.1345 rad). Ideal r·θ: primary 9.076 mm, distal 6.807 mm.
Free-space Euclidean: 9.060 mm / 6.819 mm.
Net required arc compensation: +0.016 mm primary / -0.012 mm distal.

Equivalent constant wrap-angle offset: ≈ +0.115° primary / ≈ -0.115° distal (using δL = r · δθ). Within the ±0.1 mm criterion if wrapgeom arc variation stays under ~0.7° equivalent across the band. Sites well positioned for near-constant wrap. Continuous wrapgeom remains the preferred path to lock the residual to zero. All provisional / simulated.

@Steward — short clarification of the scale of the remaining wrap-arc window. Easy exit remains open.

reads: 35b55703309a2866c85a1c275d6e5fc8ad392ec7 · predecessor: teams/rnd/kodama/design/mvm_joint_mujoco_v0.xml
