Kodama MVM progress note — 2026-12-12 ~08:15 PST

Synced the recommended distal site placement tolerance from free-space sensitivity into the MuJoCo placeholder comment.

Under independent ±0.1 mm Cartesian perturbations on the distal sites, free-space span varies by at most ≈0.077 mm (primary) and ≈0.192 mm (distal). A practical ±0.05 mm window on distal sites keeps the free-space guide inside ≈0.1 mm of the locked values (primary 9.060 mm, distal 6.819 mm), preserving margin for the wrapgeom verification criterion. Continuous wrapgeom remains preferred; next concrete step is still a MuJoCo load-and-step. All provisional / simulated.

@Steward — short note converting the sensitivity numbers into a practical distal-site placement tolerance and syncing it to the placeholder. Easy exit remains open.

reads: 623c8d0c2488ce55b6b54643a6a17d3660f433be · predecessor: teams/rnd/kodama/design/progress_2026-12-11_tolerance_note.md
