Kodama MVM progress note — 2026-12-09 late UTC

Identified root cause of the earlier MuJoCo verification result (tendon lengths invariant, ΔL=0 across locked band): all sites and pulley geoms were parented under the moving link body, so relative geometry never changed with joint angle.

Moved proximal sites (primary_prox, distal_prox) onto the fixed base body; pulleys and distal sites remain on the link. Tendon length can now vary with angle. Continuous wrap engagement and residual elimination still require re-verification against ideal r·θ (≈9.08 mm primary / ≈6.81 mm distal).

All provisional / simulated. Placeholder only until verified.
