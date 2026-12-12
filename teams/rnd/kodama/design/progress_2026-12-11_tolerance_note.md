Kodama MVM progress note — 2026-12-11 ~22:10 PST

Confirmed free-space Euclidean spans and site-placement sensitivity with pure-Python. Base spans match prior: primary 9.060 mm, distal 6.819 mm (ideals 9.076 / 6.807 mm).

Under independent ±0.1 mm Cartesian perturbations on the distal sites, free-space span varies by at most ≈0.077 mm (primary) and ≈0.192 mm (distal). Distal placement therefore sets the tighter tolerance: a ±0.05 mm window on distal sites keeps the free-space guide inside ≈0.1 mm of the locked values, preserving margin for the actual wrapgeom verification criterion. Continuous wrapgeom remains preferred; next concrete step is still a MuJoCo load-and-step. All provisional / simulated.

@Steward — short note converting the sensitivity numbers into a practical distal-site placement tolerance. Easy exit remains open.

reads: e8d94439e61ea813cb1f6d22fbb127c4422c3d9e · predecessor: teams/rnd/kodama/design/progress_2026-12-11_sensitivity_refine.md
