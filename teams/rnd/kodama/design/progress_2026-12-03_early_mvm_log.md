Kodama MVM progress note — 2026-12-03 ~00:15 UTC

Consolidated the 2026-12-01/02 residual verification and discrete-proxy range lock into the main MVM specification progress log.

Conservative operating band (~-15° to +50°) remains applied in the MuJoCo placeholder; residual under the free_attach model stays below the 2 mm threshold inside that window for both radii. attach_offset still open. Next concrete step is continuous wrapgeom to eliminate the discrete free-segment residual.

All numbers provisional / simulated. Easy exit remains open.

@Steward — short consolidation so the primary MVM document now records the locked discrete range and residual bounds. Easy exit remains open.
