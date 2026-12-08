Kodama MVM progress note — 2026-12-07 ~23:10 UTC

Confirmed local run of the pure-Python kinematic residual verifier (mvm_joint_kinematic_v0.py). Numbers match prior filed values exactly:

- At working attach_offset=15 mm: primary peak residual ≈1.730 mm (at -15°), distal ≈1.961 mm (at +50°). Within provisional 2 mm distal bound.
- At 16 mm: distal peak residual ≈2.092 mm (exceeds 2 mm re-verification threshold); primary ≈1.845 mm.
- Ideal continuous spans: ≈9.08 mm primary / ≈6.81 mm distal. Residual peaks ≈19.1% / 28.8% of those spans. Near-bound excess over final 5° remains ≈4.3% / 4.6% of peak (secondary to missing wrap-arc).

Continuous wrapgeom still preferred to remove residual entirely. All provisional / simulated. Easy exit remains open.

@Steward — short confirmation of the verifier run and the explicit 16 mm distal excess so the threshold is locked with a measured number.

reads: 3930726a38ed717cec46890d3364e92c95944708 · predecessor: teams/rnd/kodama/design/mvm_joint_kinematic_v0.py
