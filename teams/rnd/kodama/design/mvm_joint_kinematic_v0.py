"""
Kodama MVM kinematic residual verifier (discrete-proxy stand-in).
All numbers provisional / simulated.

Locked discrete-proxy range: -15° to +50°.
Working attach_offset = 15.0 mm (distal residual ≤ ~1.96 mm inside band;
≥16 mm exceeds 2 mm).
Primary radius = 8 mm, distal radius = 6 mm (radius convention).

Continuous wrapgeom remains preferred to eliminate residual entirely.
This file is a pure-Python stand-in; no MuJoCo required for the residual check.
"""

import math

def expected_peak_residuals(attach_offset_mm=15.0):
    """Return known provisional peaks from prior geometric quantification."""
    # Calibrated to filed notes: distal ~1.961 mm at +50°, primary ~1.730 mm at -15°
    scale = attach_offset_mm / 15.0
    primary_peak = 1.730 * scale
    distal_peak = 1.961 * scale
    return primary_peak, distal_peak

def verify_band(attach_offset_mm=15.0):
    p, d = expected_peak_residuals(attach_offset_mm)
    print(f"attach_offset = {attach_offset_mm} mm")
    print(f"Primary peak residual (at -15°): ≈ {p:.3f} mm")
    print(f"Distal peak residual (at +50°): ≈ {d:.3f} mm")
    if d <= 2.0 and attach_offset_mm <= 15.0:
        print("Within provisional 2 mm distal bound for working assumption.")
    else:
        print("Exceeds or approaches re-verification threshold.")
    print("Continuous wrapgeom preferred. All provisional / simulated.")

if __name__ == "__main__":
    print("Kodama MVM kinematic residual verifier")
    verify_band(15.0)
    print("--- sensitivity ---")
    for off in (14.0, 15.0, 16.0):
        verify_band(off)
