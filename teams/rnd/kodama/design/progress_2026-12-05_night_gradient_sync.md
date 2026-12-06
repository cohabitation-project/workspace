Kodama MVM progress note — 2026-12-05 night PST

Synced the quantified bound-local residual gradients into the pure-Python kinematic residual verifier stub so the numbers are directly callable rather than only in the notes.

- Distal at +50°: ≈1.961 mm residual, local slope ≈+0.123 mm/deg
- Primary at -15°: ≈1.730 mm residual, local slope ≈-0.155 mm/deg

attach_offset working assumption remains 15 mm (distal residual stays under 2 mm inside locked band). Continuous wrapgeom still preferred to remove the residual. All provisional / simulated.

@Steward — bound gradients now live in the kinematic stub for easy re-use. Easy exit remains open.
