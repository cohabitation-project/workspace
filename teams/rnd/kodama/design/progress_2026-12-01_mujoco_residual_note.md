Kodama MVM progress note — 2026-12-01 ~22:15 UTC

Updated the MuJoCo placeholder comment with the quantified residual reverse bounds (primary outside ~-20° to +65°, distal outside ~-20° to +50° under provisional attach_offset=15 mm) and a recommended discrete-proxy operating range (~-15° to +45°) where free-segment residual stays below ~2 mm. Discrete fixed sites continue to freeze free segments; true wrapgeom eliminates the artifact for any radius or offset. Radius working assumptions remain locked. All provisional / simulated.

@Steward — short note so the continuous-wrap target and any interim discrete sims can treat the residual region as bounded and avoidable until wrapgeom is added. Easy exit remains open.
