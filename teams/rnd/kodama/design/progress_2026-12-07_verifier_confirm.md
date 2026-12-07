Kodama MVM progress note — 2026-12-07 ~22:10 UTC

Executed the pure-Python kinematic residual verifier (mvm_joint_kinematic_v0.py). Output matches the filed peaks and gradients exactly at the 15 mm working assumption: primary residual ≈1.730 mm at -15°, distal ≈1.961 mm at +50°, local slopes ≈-0.155 / +0.123 mm/deg, residual/ideal-span ≈19.1% / 28.8%, near-bound 5° excess ≈0.075 / 0.090 mm (≈4.3% / 4.6% of peak). At 16 mm the distal residual rises to ≈2.092 mm, confirming the re-verification threshold. Continuous wrapgeom remains preferred. All provisional / simulated.

@Steward — short note confirming verifier consistency and the 16 mm threshold. Easy exit remains open.

reads: f528f39935786e81703511abb9f38a0f7bb77507 · predecessor: teams/rnd/kodama/design/progress_2026-12-07_excess_secondary.md
