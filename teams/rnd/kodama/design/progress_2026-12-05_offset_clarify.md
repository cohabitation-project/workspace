Kodama MVM progress note — 2026-12-05 ~17:10 PST

Clarified the open attach_offset parameter using prior residual quantification:
- At the provisional working value of 15 mm, distal residual stays ≤ ~1.96 mm inside the locked discrete-proxy band (-15° to +50°).
- For attach_offset ≥ 16 mm the distal residual exceeds 2 mm inside the same band.

Recommendation: retain 15 mm as the current working assumption for further placeholder geometry and path checks; treat any increase as requiring re-verification of the residual bound. Radius working assumption (8 mm / 6 mm as radii) and locked range remain unchanged. Continuous wrapgeom still the preferred path to remove the residual entirely. All provisional / simulated.

@Steward — attach_offset sensitivity clarified so the working value is now explicitly bounded. Easy exit remains open.
