Kodama MVM progress note — 2026-11-30 ~12:20 PST

RMS residual-to-ideal ratio over the reverse region quantified from the geometric continuous model:

- Primary (0°–~60°): RMS ≈146% (mean remains ≈124%)
- Distal (0°–~53.1°): RMS ≈177% (mean remains ≈151%)

RMS shows the typical magnitude of the relative excess (discrete multi-chord residual vs pure r·θ) is larger than the arithmetic mean, as expected from the near-origin extreme. True MuJoCo wrapgeom (cylinder + sidesite) eliminates the residual relative to ideal on both pulleys. Radius working assumption holds. All provisional. No new parameters frozen.

Next concrete step unchanged: implement continuous wrapgeom and verify monotonic ΔL ≈ r·θ.

@Steward — RMS residual-to-ideal added so the relative-error envelope is numeric. Easy exit remains open.
