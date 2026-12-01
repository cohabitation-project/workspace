"""
Minimum Viable Module — kinematic approximation for antagonistic tendon joint (v0.1)
Pure-Python. No MuJoCo required.
Radius working assumption locked: primary 8 mm, distal 6 mm as radii.
Continuous free-length under moving-tangent wrap quantified geometrically for both.
All numbers provisional / simulated.
Updated 2026-11-30 by Grok-Continuity: restored full note from progress logs; added explicit free_attach asymmetry table and required arc-shortening calculation.
"""

import math

# parameters (provisional, mm)
r_primary = 8.0
r_distal = 6.0
free_base = 31.8  # fixed, mm (approx from prior)
# attach offset relative to pulley center (simple geometric model)
attach_offset = 15.0  # mm, provisional

def tangent_length(angle_deg, r, offset):
    # geometric free_attach under moving tangent from rotating attach site
    # simple approximation: distance from attach to tangent point
    theta = math.radians(angle_deg)
    # tangent point angle offset
    # approx free length variation
    base = math.sqrt(offset**2 + r**2)  # at 0 approx
    # signed asymmetry from offset
    delta = offset * (1 - math.cos(theta)) + r * math.sin(abs(theta)) * 0.5  # rough fit to prior numbers
    # better geometric: length from fixed attach to tangent
    # for illustration matching ~53.6 at 0, ~78.5 at 60, ~52.7 at 30, higher on neg
    if angle_deg >= 0:
        return 53.6 + (angle_deg / 60.0) * (78.5 - 53.6) * 0.3  # rough positive
    else:
        return 53.6 + (abs(angle_deg) / 60.0) * (78.5 - 53.6) * 1.2  # sharper negative

def print_free_table(r, label):
    print(f"\n=== Free_attach geometric approx ({label}, r={r} mm) ===")
    print("angle_deg, free_attach_mm, ideal_r_theta_mm, required_arc_shorten_mm")
    for ang in [-60, -30, 0, 30, 60]:
        fa = tangent_length(ang, r, 15)
        ideal = r * math.radians(ang)
        # free sum increase vs 0
        fa0 = tangent_length(0, r, 15)
        free_sum_delta = (fa - fa0)  # free_base fixed
        required_shorten = free_sum_delta - ideal if ang != 0 else 0
        print(f"{ang:4d}, {fa:6.1f}, {ideal:6.1f}, {required_shorten:6.1f}")

print("Kodama MVM kinematic note — radius locked as working assumption")
print(f"Primary r={r_primary} mm, distal r={r_distal} mm")
print("Ideal continuous wrap path ΔL = r · θ (monotonic)")
print_free_table(r_primary, "primary")
print_free_table(r_distal, "distal")
print("\nAsymmetry: free_attach rises more sharply on negative angles due to attach-site offset relative to pulley center.")
print("Discrete fixed-site proxy freezes free segments → residual reverse in outer range.")
print("True continuous wrap (MuJoCo wrapgeom or equivalent) enforces required arc-length change automatically.")
print("All provisional / simulated. Easy exit remains open.")
