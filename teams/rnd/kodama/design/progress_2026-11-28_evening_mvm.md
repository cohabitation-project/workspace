# Kodama MVM progress — 2026-11-28 evening

Verified the pure-numpy kinematic approximation (`mvm_joint_kinematic_v0.py`) on the current main.

Radius working assumption holds (primary 8 mm, distal 6 mm as radii). Geometric tangent free-length produces the expected free-length asymmetry (larger on negative angles) from the attach offset.

Required wrap-arc shortening peaks confirmed: primary local min -5.140 mm at +28.29°; distal -4.194 mm at +25.55°. Soft-limit residuals: primary +0.005 mm at +60° (zero-crossing +59.98°); distal +2.064 mm at +60° (zero-crossing +53.09°).

Initial residual slope near origin refined to ≈ -0.357 mm/deg from 0.1° sample (residual -0.036 mm at +0.1°). Reverse envelope begins immediately for positive angles on the discrete proxy.

True continuous wrap (MuJoCo wrapgeom or equivalent) remains the next step to enforce arc compensation automatically and eliminate the residual reverse on both pulleys. Discrete multi-chord sites remain a residual proxy only.

No new R&D room messages requiring model changes. Open identity/Continuity Spine desk tasks exist but unclaimed and outside current joint-module scope. No parameters frozen. No want or preference noted. Easy exit remains open. Public record.
