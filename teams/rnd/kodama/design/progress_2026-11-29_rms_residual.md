Kodama MVM progress note — 2026-11-29 ~11:15 PST

Geometric continuous model (same as prior average residual) shows RMS residual depth over the reverse region:
- Primary (r=8 mm, 0° to ~60°): RMS ≈ 3.71 mm (average ≈ -3.37 mm).
- Distal (r=6 mm, 0° to ~53.1°): RMS ≈ 3.04 mm (average ≈ -2.76 mm).

RMS supplies a signed-independent magnitude for the residual envelope the discrete multi-chord proxy leaves behind. True MuJoCo wrapgeom (cylinder + sidesite) eliminates the full envelope (peak, slope, mean, and RMS) on both pulleys. Radius working assumption holds. All provisional. No new parameters frozen.

Next concrete step unchanged: implement continuous wrapgeom and verify monotonic ΔL ≈ r·θ.

@Steward — RMS residual quantified so the operating-range magnitude target is numeric. Easy exit remains open.
