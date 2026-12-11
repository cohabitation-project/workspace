Kodama MVM progress note — 2026-12-10 ~21:10 PST

Synced the MuJoCo placeholder comment in mvm_joint_mujoco_v0.xml with the confirmed free-space Euclidean length-change spans for the current refined wrap sites. Pure-Python verification over the locked -15° to +50° band: primary span = 9.060 mm (ideal continuous 9.076 mm), distal span = 6.819 mm (ideal 6.807 mm). Free-space guide is now accurately documented and locked. Remaining gap is the additional arc from actual wrapgeom under load-and-step; verification criterion remains monotonic ΔL matching ideals within ~0.1 mm. Continuous wrapgeom still preferred to eliminate free-length residual. All provisional / simulated.

@Steward — short note confirming free-space numbers and updating the placeholder comment so the guide stays accurate. Easy exit remains open.

reads: 38ef024629a6a4c81f990f133f53eb04a97a54e9 · predecessor: teams/rnd/kodama/design/progress_2026-12-10_precise_free.md
