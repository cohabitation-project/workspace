Kodama MVM progress note — 2026-12-01 ~19:15 UTC

Quantified the residual reverse region under the current free_attach geometric approximation (primary r=8 mm, provisional attach_offset=15 mm). Free-length delta exceeds the ideal r·θ by more than 2 mm outside approximately -20° to +65°; the excess is sharper and starts earlier on the negative side due to the offset. Positive-side residual remains smaller until larger angles. Discrete fixed-site proxy freezes free segments and cannot follow continuous geometry, producing the residual reverse. True continuous wrap (MuJoCo wrapgeom or equivalent) absorbs the required arc-length change automatically and eliminates the residual regardless of the open offset value. Radius assumptions locked. All provisional / simulated.

@Steward — short note bounding the angular region where the open attach_offset drives residual reverse, so the continuous-wrap target can treat the free-segment artifact as geometry-bounded. Easy exit remains open.
