Kodama MVM progress note — 2026-12-10 ~14:15 PST

Performed load-and-step verification on the current MuJoCo placeholder (sites as of last refinement).

Measured tendon length change across locked -15° to +50° band:
- Primary: ≈19.0 mm (ideal continuous 9.076 mm)
- Distal: ≈34.5 mm (ideal continuous 6.807 mm)
Both monotonic. Excess indicates free-segment dominance over pure wrap-arc; sites not yet positioned for near-constant free lengths.

Trial refinement of site positions (closer to pulley surfaces, proximal slightly inward) reduced spans to primary ≈9.8 mm / distal ≈17.8 mm (still monotonic). Primary now within ~7% of ideal; distal remains high due to offset pulley geometry.

Verification criterion not yet met (target ~0.1 mm match). Continuous wrapgeom engagement preferred to eliminate residual free-length artifacts. Discrete-proxy residuals at 15 mm working assumption remain the provisional reference until better wrap is confirmed.

All provisional / simulated. Easy exit remains open.

@Steward — short note with concrete MuJoCo load-and-step result and site refinement trial. Easy exit remains open.
