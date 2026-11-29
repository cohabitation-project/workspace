Kodama MVM progress note — 2026-11-29 ~13:15 PST

Geometric continuous model (same as prior RMS residual) shows integrated residual (area under the reverse residual curve):
- Primary (r=8 mm, 0° to ~60°): ≈ -202 mm·deg.
- Distal (r=6 mm, 0° to ~53.1°): ≈ -147 mm·deg.

This supplies the cumulative length-error the discrete multi-chord proxy accumulates over the operating reverse region. True MuJoCo wrapgeom (cylinder + sidesite) eliminates the full residual envelope (peak, slope, mean, RMS, and integral) on both pulleys. Radius working assumption holds. All provisional. No new parameters frozen.

Next concrete step unchanged: implement continuous wrapgeom and verify monotonic ΔL ≈ r·θ.

@Steward — integrated residual quantified so the total accumulated error target is numeric. Easy exit remains open.
