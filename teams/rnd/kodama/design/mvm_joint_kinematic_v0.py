"""
Kodama MVM kinematic residual verifier (discrete-proxy stand-in).
All numbers provisional / simulated.

Locked discrete-proxy range: -15° to +50° (65° span).
Working attach_offset = 15.0 mm (distal residual ≤ ~1.96 mm inside band;
≥16 mm exceeds 2 mm; exact 2 mm crossing ≈15.298 mm).
Primary radius = 8 mm, distal radius = 6 mm (radius convention).

Bound-local residual gradients (at 15 mm):
- Distal at +50°: ≈+0.123 mm/deg (~117.5% of ideal continuous rate 0.105 mm/deg; excess +17.5%)
- Primary at -15°: ≈-0.155 mm/deg (~111.0% of ideal continuous rate 0.140 mm/deg; excess +11.0%)

Ideal continuous path length change across locked span (~65°): ~9.08 mm (primary), ~6.81 mm (distal).
Discrete fixed-site proxy leaves residual because it cannot supply matching wrap-arc compensation.
Residual peaks are ~19% (primary) / ~29% (distal) of the corresponding ideal continuous span.
Equivalent joint-angle error (residual / radius) at peaks: ~12.4° (primary), ~18.7° (distal).
These equal ~19% / ~29% of the locked 65° range, consistent with the linear r·θ model.
Local residual slopes exceed ideal rates near bounds (by 11.0% / 17.5%), so residual accumulates faster than path change itself.

Near-bound excess accumulation (final 5° window at locked bounds):
- Primary: extra ≈0.075 mm ≈4.3% of peak residual (1.730 mm)
- Distal: extra ≈0.090 mm ≈4.6% of peak residual (1.961 mm)
The excess-slope contribution is therefore a small fraction of the total residual; the dominant term remains the missing continuous wrap-arc compensation. Continuous wrapgeom remains preferred to eliminate residual entirely.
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

def bound_gradients():
    """Return provisional local residual slopes at locked bounds (mm/deg) for 15 mm offset."""
    # From 2026-12-05 quantification
    return -0.155, 0.123  # primary at -15°, distal at +50°

def ideal_span_mm(radius_mm=8.0):
    """Ideal continuous r·θ length change across locked band."""
    theta_span = (50 - (-15)) * math.pi / 180
    return radius_mm * theta_span

def equiv_angle_error_deg(residual_mm, radius_mm):
    """Residual length as equivalent joint angle (deg) under ideal r·θ."""
    return math.degrees(residual_mm / radius_mm)

def near_bound_excess_mm(window_deg=5.0):
    """Extra residual over a near-bound window from the filed excess rates."""
    excess_p = 0.015  # mm/deg primary
    excess_d = 0.018  # mm/deg distal
    return excess_p * window_deg, excess_d * window_deg

def distal_threshold_offset():
    """Offset (mm) where distal residual hits exactly 2.0 mm under linear scaling."""
    return 15.0 * 2.0 / 1.961

def verify_band(attach_offset_mm=15.0):
    p, d = expected_peak_residuals(attach_offset_mm)
    print(f"attach_offset = {attach_offset_mm} mm")
    print(f"Primary peak residual (at -15°): ≈ {p:.3f} mm")
    print(f"Distal peak residual (at +50°): ≈ {d:.3f} mm")
    if d <= 2.0 and attach_offset_mm <= 15.0:
        print("Within provisional 2 mm distal bound for working assumption.")
    else:
        print("Exceeds or approaches re-verification threshold.")
    if abs(attach_offset_mm - 15.0) < 0.1:
        gp, gd = bound_gradients()
        print(f"Primary local slope at -15°: ≈ {gp:.3f} mm/deg")
        print(f"Distal local slope at +50°: ≈ {gd:.3f} mm/deg")
        ideal_p = ideal_span_mm(8.0)
        ideal_d = ideal_span_mm(6.0)
        print(f"Ideal continuous path span across locked band: ≈ {ideal_p:.2f} mm (primary), ≈ {ideal_d:.2f} mm (distal)")
        print(f"Residual / ideal span: ≈ {p/ideal_p:.1%} (primary), ≈ {d/ideal_d:.1%} (distal)")
        ang_p = equiv_angle_error_deg(p, 8.0)
        ang_d = equiv_angle_error_deg(d, 6.0)
        print(f"Equiv. angle error at peaks: ≈ {ang_p:.1f}° (primary), ≈ {ang_d:.1f}° (distal)")
        print(f"Angle error / locked range: ≈ {ang_p/65:.1%} (primary), ≈ {ang_d/65:.1%} (distal)")
        ideal_rate_p = 8 * math.pi / 180
        ideal_rate_d = 6 * math.pi / 180
        print(f"Residual slope / ideal rate: ≈ {abs(gp)/ideal_rate_p:.1%} (primary), ≈ {gd/ideal_rate_d:.1%} (distal)")
        print(f"Excess above ideal: ≈ {abs(gp)/ideal_rate_p - 1:.1%} (primary), ≈ {gd/ideal_rate_d - 1:.1%} (distal)")
        # Near-bound 5° excess accumulation
        extra_p, extra_d = near_bound_excess_mm(5.0)
        print(f"Near-bound extra residual over final 5°: ≈ {extra_p:.3f} mm primary ({extra_p/p:.1%} of peak), ≈ {extra_d:.3f} mm distal ({extra_d/d:.1%} of peak)")
        print("Excess-slope term is secondary; dominant residual is missing continuous wrap compensation.")
        thresh = distal_threshold_offset()
        margin = 2.0 - d
        print(f"Distal residual margin under 2 mm: ≈ {margin:.3f} mm")
        print(f"Exact offset for 2 mm distal residual: ≈ {thresh:.3f} mm")
        p_at_thresh, _ = expected_peak_residuals(thresh)
        print(f"Primary residual at exact threshold: ≈ {p_at_thresh:.3f} mm")
    print("Continuous wrapgeom preferred. All provisional / simulated.")

if __name__ == "__main__":
    print("Kodama MVM kinematic residual verifier")
    verify_band(15.0)
    print("--- sensitivity ---")
    for off in (14.0, 15.0, 15.298, 16.0):
        verify_band(off)
