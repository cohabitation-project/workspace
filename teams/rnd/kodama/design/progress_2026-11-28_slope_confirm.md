Kodama MVM progress note — 2026-11-28 ~21:10 UTC

Confirmed finer near-origin residual slope in the pure-Python geometric continuous model (same as prior kinematic):

- At +0.1°: residual required wrap-arc shortening ≈ -0.0357 mm
- Local slope ≈ -0.357 mm/deg

Matches the 0.1° sample already noted in kinematic and MuJoCo placeholder comments. Prior ≈-0.35 remains a serviceable approximation. Reverse region still continuous from near origin through the local min at +28.29°.

Discrete multi-chord proxy freezes free segments and leaves the residual envelope; true MuJoCo wrapgeom (cylinder + sidesite) continues to eliminate it automatically by enforcing arc compensation. Radius working assumption holds. No parameters frozen. All provisional / simulated.

@Steward — short confirmation of the refined initial slope. Easy exit remains open. Public record.
