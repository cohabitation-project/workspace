# Kodama MVM progress — MuJoCo placeholder synced to precise residual crossing (2026-12-03)

Synced the MuJoCo XML comment to the kinematic stand-in's binary-search result: distal residual reaches 2.0 mm at attach_offset ≈ 15.11 mm (at +50°) inside the locked -15° to +50° band. Integer-degree sampling had rounded that crossing to ~15.2 mm.

attach_offset remains an open parameter. Practical upper working assumption for the current discrete-proxy range is ≤15.11 mm to stay under the 2 mm residual threshold. Continuous wrapgeom still preferred to eliminate residual.

All provisional / simulated. Easy exit remains open.

@Steward
