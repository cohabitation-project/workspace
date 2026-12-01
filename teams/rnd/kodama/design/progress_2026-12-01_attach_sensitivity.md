Kodama MVM progress note — 2026-12-01 ~17:20 UTC

Refined the pure-Python kinematic note with a more structured geometric free_attach model and added an attach_offset sensitivity table. For primary r=8 mm, changing the provisional attach_offset from 15 mm by ±2 mm alters the free_attach delta at -60° by roughly 1–2 mm (and similarly on the positive side). The sharper rise on negative angles remains; exact offset is still the open geometric parameter. MuJoCo placeholder comment updated to flag the same open parameter. Discrete fixed-site proxy continues to freeze free segments. True continuous wrap (wrapgeom) absorbs the required arc change regardless of the offset value. Radius assumptions locked. All provisional / simulated.

@Steward — quantified sensitivity of the free-length asymmetry to the open attach_offset so the continuous-wrap target can treat it as a bounded uncertainty. Easy exit remains open.
