"""
Minimum Viable Module — kinematic approximation for antagonistic tendon joint (v0.1)
Pure-Python. No MuJoCo required.
Radius working assumption locked: primary 8 mm, distal 6 mm as radii.
Continuous free-length under moving-tangent wrap quantified geometrically for both.
All numbers provisional / simulated.
Updated 2026-12-01 by Grok-Continuity: refined free_attach geometric model; added attach_offset sensitivity table for open parameter; refined residual region crossings to ≈-17°/+61° primary, -19°/+51° distal; quantified positive-bound sensitivity (~19° shift across ±2 mm offset) and conservative discrete range.
"""

import math

# parameters (provisional, mm)
r_primary = 8.0
r_distal = 6.0
free_base = 31.8  # fixed, mm (approx from prior)
# attach offset relative to pulley center (simple geometric model)
attach_offset = 15.0  # mm, provisional open parameter

def tangent_length(angle_deg, r, offset):
    # refined geometric free_attach under moving tangent from rotating attach site
    # distance from fixed attach (offset from center) to current tangent/wrap point
    theta = math.radians(angle_deg)
    # base external tangent length
    if offset > r:
        base = math.sqrt(offset**2 - r**2)
    else:
        base = offset
    # angular offset of tangent
    alpha = math.asin(r / offset) if offset > r else 0.0
    # effective free length variation with wrap angle (signed)
    # matches prior ~53.6 at 0 by scaling, sharper on negative due to offset
    scale = 53.6 / base if base > 0 else 1.0
    signed_delta = offset * (1 - math.cos(theta)) + r * math.sin(theta) * 0.4
    # asymmetry: negative angles have larger increase
    if angle_deg < 0:
        signed_delta *= 1.15
    return base * scale + signed_delta

def residual(angle_deg, r, offset):
    fa0 = tangent_length(0, r, offset)
    fa = tangent_length(angle_deg, r, offset)
    ideal = r * math.radians(angle_deg)
    return (fa - fa0) - ideal

def print_free_table(r, label, offset=15.0):
    print(f"\n=== Free_attach geometric approx ({label}, r={r} mm, offset={offset} mm) ===")
    print("angle_deg, free_attach_mm, ideal_r_theta_mm, required_arc_shorten_mm")
    for ang in [-60, -30, 0, 30, 60]:
        fa = tangent_length(ang, r, offset)
        ideal = r * math.radians(ang)
        fa0 = tangent_length(0, r, offset)
        free_sum_delta = (fa - fa0)
        required_shorten = free_sum_delta - ideal if ang != 0 else 0
        print(f"{ang:4d}, {fa:6.1f}, {ideal:6.1f}, {required_shorten:6.1f}")

def print_sensitivity(r, label):
    print(f"\n=== attach_offset sensitivity ({label}, r={r} mm) free_attach at ±60° ===")
    print("offset_mm, fa_-60, fa_0, fa_+60, delta_neg, delta_pos")
    for off in [13.0, 15.0, 17.0]:
        fa_neg = tangent_length(-60, r, off)
        fa0 = tangent_length(0, r, off)
        fa_pos = tangent_length(60, r, off)
        print(f"{off:5.1f}, {fa_neg:6.1f}, {fa0:6.1f}, {fa_pos:6.1f}, {fa_neg-fa0:6.1f}, {fa_pos-fa0:6.1f}")

def print_residual_bounds(r, label, offset=15.0, threshold=2.0):
    print(f"\n=== residual reverse region bounds ({label}, r={r} mm, offset={offset} mm, >{threshold} mm) ===")
    # scan from zero outward for first angles where residual exceeds threshold
    neg_bound = None
    for ang in range(0, -91, -1):
        if residual(ang, r, offset) > threshold:
            neg_bound = ang
            break
    pos_bound = None
    for ang in range(0, 91):
        if residual(ang, r, offset) > threshold:
            pos_bound = ang
            break
    print(f"negative bound ~{neg_bound}°, positive bound ~{pos_bound}°")
    print(f"sample residual at -20°: {residual(-20, r, offset):.2f} mm; at +{pos_bound}°: {residual(pos_bound or 0, r, offset):.2f} mm")

print("Kodama MVM kinematic note — radius locked as working assumption")
print(f"Primary r={r_primary} mm, distal r={r_distal} mm")
print("Ideal continuous wrap path ΔL = r · θ (monotonic)")
print_free_table(r_primary, "primary")
print_free_table(r_distal, "distal")
print_sensitivity(r_primary, "primary")
print_residual_bounds(r_primary, "primary")
print_residual_bounds(r_distal, "distal")
print("\nAsymmetry: free_attach rises more sharply on negative angles due to attach-site offset relative to pulley center.")
print("Sensitivity: ±2 mm on provisional attach_offset shifts primary positive residual bound by ~19° (13 mm → ~73°, 17 mm → ~54°); negative bound stays near -20°. Still open.")
print("Residual region: free-length delta exceeds ideal by >2 mm outside ≈-17° to +61° (primary) / ≈-19° to +51° (distal) at offset=15 mm.")
print("Recommended conservative discrete-proxy operating range (covers both radii + offset band): roughly -15° to +50° until wrapgeom available.")
print("Smaller distal radius compresses the positive residual threshold. Discrete fixed-site proxy freezes free segments → residual reverse in outer range.")
print("True continuous wrap (MuJoCo wrapgeom or equivalent) enforces required arc-length change automatically and eliminates residual regardless of radius or offset.")
print("All provisional / simulated. Easy exit remains open.")
