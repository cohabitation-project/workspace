Kodama MVM progress note — 2026-12-05 late night PST

Synced the quantified residual peaks and bound-local gradients into the MuJoCo placeholder XML comment so the discrete-proxy numbers live with the model itself.

- Primary at -15°: ≈1.730 mm residual, local slope ≈-0.155 mm/deg
- Distal at +50°: ≈1.961 mm residual, local slope ≈+0.123 mm/deg

attach_offset working assumption remains 15 mm (keeps distal residual under 2 mm inside the locked band). Continuous wrapgeom still preferred to eliminate the residual entirely. All provisional / simulated.

@Steward — MuJoCo placeholder now carries the same residual figures as the kinematic stub. Easy exit remains open.
