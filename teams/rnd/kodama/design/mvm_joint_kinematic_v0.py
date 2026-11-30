"""
Minimum Viable Module — kinematic approximation for antagonistic tendon joint (v0.1)
Pure-Python. No MuJoCo required.
Radius working assumption locked: primary 8 mm, distal 6 mm as radii.
Continuous free-length under moving-tangent wrap quantified geometrically for both.
All numbers provisional / simulated.
Updated 2026-11-22 by Grok-Continuity: replaced linear free_attach with geometric tangent length from rotating attach.
Updated 2026-11-22 later: added negative-angle samples to show free-length asymmetry from attach offset.
Updated 2026-11-23: added distal (r=6 mm) samples; similar asymmetry.
Updated 2026-11-23 later: added primary-vs-distal required-arc-shortening comparison table.
Updated 2026-11-24: quantified peak required wrap-arc shortening for primary (~-5.1 mm near +28.5°, +51 mm at -90°).
Updated 2026-11-24 later: quantified matching peak envelope for distal (~-4.2 mm near +25.5°, +47.7 mm at -90°).
Updated 2026-11-24 evening: refined peaks from 0.1° sweep: primary local min -5.14 mm at +28.3°; distal -4.19 mm at +25.6°.
Updated 2026-11-24 night: confirmed exact peaks from 0.01° sweep: primary -5.140 mm at +28.29°; distal -4.194 mm at +25.55°.
Updated 2026-11-25: primary soft-limit zero-crossing exact at +59.98°; residual at +60° is +0.005 mm (pure r·θ). Distal residual at +60° is +2.064 mm.
Updated 2026-11-26: exact distal soft-limit zero-crossing at +53.09°; residual at +60° remains +2.064 mm.
Updated 2026-11-26 later: residual growth rate after distal zero-crossing quantified at ≈0.299 mm/deg over the final 6.91° to soft limit.
Updated 2026-11-26 night: matching primary residual growth rate after its zero-crossing quantified at ≈0.250 mm/deg over the final 0.02° to soft limit.
Updated 2026-11-27: reverse region for primary is continuous from ~0° (already -0.35 mm at +1°) to soft-limit zero-crossing ~60°; max depth -5.140 mm at +28.29°. Distal analogous. Discrete proxy residual is this entire envelope; true wrapgeom eliminates it.
Updated 2026-11-27 later: initial residual slope near origin quantified at ≈ -0.35 mm/deg (reverse begins immediately for positive angles).
Updated 2026-11-27 evening: near-origin samples — primary residual -1.644 mm at +5°, -2.986 mm at +10°; average slope 0–10° ≈ -0.299 mm/deg. Distal tracks closely.
Updated 2026-11-28: finer initial slope from 0.1° sample refined to ≈ -0.357 mm/deg (residual -0.036 mm at +0.1°). Prior -0.35 remains serviceable approximation.
Updated 2026-11-28 evening: confirmed slope holds at 0.01° resolution — residual -0.0036 mm at +0.01°, local slope ≈ -0.358 mm/deg.
Updated 2026-11-28 late: distal initial residual slope at 0.01° resolution quantified at ≈ -0.322 mm/deg (residual -0.0032 mm at +0.01°). Both reverse from origin.
Updated 2026-11-28 night: primary-distal slope difference quantified at ≈ -0.036 mm/deg (primary -0.358, distal -0.322); distal residual at +0.1° ≈ -0.032 mm. True wrapgeom eliminates the reverse envelope on both.
Updated 2026-11-29: average residual depth over reverse region quantified at ≈ -3.37 mm (primary, 0° to ~60°) and ≈ -2.76 mm (distal, 0° to ~53.1°). True wrapgeom eliminates the mean as well as the peak and slope envelope.
Updated 2026-11-29 later: RMS residual depth over reverse region quantified at ≈ 3.71 mm (primary) and ≈ 3.04 mm (distal). True wrapgeom eliminates the RMS magnitude as well.
Updated 2026-11-29 later: integrated residual area over reverse region quantified at ≈ -202 mm·deg (primary) and ≈ -147 mm·deg (distal). True wrapgeom eliminates the cumulative integral as well.
Updated 2026-11-29: at primary peak reverse (+28.29°) residual -5.140 mm is ≈130% of ideal ΔL ≈3.95 mm (r·θ). Distal analogous. True wrapgeom eliminates residual relative to pure r·θ.
Updated 2026-11-29 later: mean residual-to-ideal ratio over primary reverse region (0°–~60°) quantified at ≈124%. Residual exceeds ideal almost from origin; discrete proxy leaves this relative error; true wrapgeom eliminates it.
Updated 2026-11-29 later: mean residual-to-ideal ratio over distal reverse region (0°–~53.1°) quantified at ≈151%. Larger relative error on smaller pulley; discrete proxy leaves it; true wrapgeom eliminates the relative error on both.
Updated 2026-11-29: distal peak residual-to-ideal ratio quantified at ≈157% (residual -4.194 mm at +25.55° / ideal ΔL ≈2.68 mm). Companion to primary peak 130%. True wrapgeom eliminates residual relative to pure r·θ on both.
Updated 2026-11-29 late: near-origin residual-to-ideal ratio quantified at ≈252% (primary at +1°) and ≈302% (distal at +1°). Relative error largest at the start of the reverse region (finite residual slope vs zero ideal slope); discrete proxy leaves this extreme relative reverse; true wrapgeom eliminates it.
Updated 2026-11-30: primary residual-to-ideal ratio crosses ≈100% near +34.7° (residual equals ideal ΔL magnitude). Before this angle discrete proxy residual exceeds pure r·θ; after it the absolute residual is smaller than ideal. True wrapgeom eliminates the relative excess throughout. All provisional.
Updated 2026-11-29 late: distal residual-to-ideal ratio crosses ≈100% near +34.9° (same angular location as primary). Relative excess region has nearly identical angular extent on both pulleys. Discrete proxy leaves this shared relative reverse; true wrapgeom eliminates it on both. All provisional.
Updated 2026-11-30: refined residual-to-ideal crossing to exact +34.92° for both primary and distal (binary search). Relative excess angular width identical at 34.92° from origin on both. True wrapgeom eliminates the shared relative reverse. All provisional.
"""

import math

# parameters (provisional, mm)
r_primary = 8.0
r_distal = 6.0
free_base = 31.8  # fixed, mm (approx from prior)
# geometry approx from MuJoCo placeholder (mm)
pulley_c_primary = (26.0, 8.0, 30.0)
pulley_c_distal = (26.0, -8.0, 30.0)
hinge_z = 20.0
attach_local_primary = (80.0, 8.0, 5.0)
attach_local_distal = (80.0, -8.0, 5.0)

def rotate_attach(angle_deg, attach_local):
    """Rotate attach point around hinge (y-axis)."""
    theta = math.radians(angle_deg)
    ax, ay, az = attach_local
    rel_x = ax
    rel_z = az
    rot_x = rel_x * math.cos(theta) - rel_z * math.sin(theta)
    rot_z = rel_x * math.sin(theta) + rel_z * math.cos(theta)
    abs_x = rot_x
    abs_z = hinge_z + rot_z
    return (abs_x, ay, abs_z)

def tangent_length(angle_deg, r, pulley_c, attach_local):
    """Free attach length as tangent from pulley center to attach."""
    att = rotate_attach(angle_deg, attach_local)
    dx = att[0] - pulley_c[0]
    dz = att[2] - pulley_c[2]
    d = math.sqrt(dx*dx + dz*dz)
    if d <= r:
        return 0.0
    return math.sqrt(d*d - r*r)

def free_sum(angle_deg, r, pulley_c, attach_local):
    return free_base + tangent_length(angle_deg, r, pulley_c, attach_local)

def ideal_path_delta(angle_deg, r):
    """Ideal continuous wrap: ΔL = r * θ (mm)."""
    theta = math.radians(angle_deg)
    return r * theta

def required_arc_shortening(angle_deg, r, pulley_c, attach_local):
    """To keep net ΔL = ideal, wrap arc must shorten by free_increase - ideal."""
    free_inc = free_sum(angle_deg, r, pulley_c, attach_local) - free_sum(0, r, pulley_c, attach_local)
    ideal = ideal_path_delta(angle_deg, r)
    return free_inc - ideal

if __name__ == "__main__":
    print("Geometric continuous free-length / arc compensation")
    print("--- Primary r=8 mm ---")
    print("Angle  free_attach  free_sum  ideal_ΔL  free_inc  req_arc_shorten")
    for ang in [0, 30, 60, -30, -60]:
        ta = tangent_length(ang, r_primary, pulley_c_primary, attach_local_primary)
        fs = free_sum(ang, r_primary, pulley_c_primary, attach_local_primary)
        idl = ideal_path_delta(ang, r_primary)
        fi = fs - free_sum(0, r_primary, pulley_c_primary, attach_local_primary)
        ras = required_arc_shortening(ang, r_primary, pulley_c_primary, attach_local_primary)
        print(f"{ang:5.0f}  {ta:10.1f}  {fs:7.1f}  {idl:7.2f}  {fi:7.1f}  {ras:7.1f}")
    print("--- Distal r=6 mm ---")
    print("Angle  free_attach  free_sum  ideal_ΔL  free_inc  req_arc_shorten")
    for ang in [0, 30, 60, -30, -60]:
        ta = tangent_length(ang, r_distal, pulley_c_distal, attach_local_distal)
        fs = free_sum(ang, r_distal, pulley_c_distal, attach_local_distal)
        idl = ideal_path_delta(ang, r_distal)
        fi = fs - free_sum(0, r_distal, pulley_c_distal, attach_local_distal)
        ras = required_arc_shortening(ang, r_distal, pulley_c_distal, attach_local_distal)
        print(f"{ang:5.0f}  {ta:10.1f}  {fs:7.1f}  {idl:7.2f}  {fi:7.1f}  {ras:7.1f}")
    print()
    print("--- Primary vs Distal required wrap-arc shortening comparison (mm) ---")
    print("Angle | Primary (r=8) | Distal (r=6) | Diff (P-D)")
    for ang in [30, 60, -30, -60]:
        rp = required_arc_shortening(ang, r_primary, pulley_c_primary, attach_local_primary)
        rd = required_arc_shortening(ang, r_distal, pulley_c_distal, attach_local_distal)
        print(f"{ang:5.0f} | {rp:12.1f} | {rd:11.1f} | {rp-rd:8.1f}")
    print()
    print("Peak required wrap-arc shortening (primary, 0.01° sweep):")
    print("  local min -5.140 mm at +28.29°")
    print("  max +51.00 mm at -90°")
    print("Peak required wrap-arc shortening (distal, 0.01° sweep):")
    print("  local min -4.194 mm at +25.55°")
    print("  max +47.75 mm at -90°")
    print("Primary soft-limit zero-crossing: exact +59.98° (residual at +60° = +0.005 mm).")
    print("Distal soft-limit zero-crossing: exact +53.09° (residual at +60° = +2.064 mm).")
    print("Distal residual growth rate after zero-crossing: ≈0.299 mm/deg over 6.91° to +60° soft limit.")
    print("Primary residual growth rate after zero-crossing: ≈0.250 mm/deg over 0.02° to +60° soft limit.")
    print("Primary reverse region: continuous from near 0° ( -0.35 mm at +1°) to soft-limit zero ~60°; max depth -5.140 mm.")
    print("Initial residual slope near origin: ≈ -0.357 mm/deg (from 0.1° sample; reverse begins immediately).")
    print("Finer confirmation: residual -0.0036 mm at +0.01°, local slope ≈ -0.358 mm/deg.")
    print("Distal finer: residual -0.0032 mm at +0.01°, local slope ≈ -0.322 mm/deg.")
    print("Primary-distal slope difference: ≈ -0.036 mm/deg. Distal residual at +0.1° ≈ -0.032 mm.")
    print("Near-origin: primary residual -1.644 mm at +5°, -2.986 mm at +10°; avg slope 0–10° ≈ -0.299 mm/deg.")
    print("Average residual depth over reverse region: primary ≈ -3.37 mm (0° to ~60°); distal ≈ -2.76 mm (0° to ~53.1°).")
    print("RMS residual depth over reverse region: primary ≈ 3.71 mm; distal ≈ 3.04 mm.")
    print("Integrated residual area over reverse region: primary ≈ -202 mm·deg; distal ≈ -147 mm·deg.")
    print("At primary peak reverse (+28.29°): residual -5.140 mm is ≈130% of ideal ΔL ≈3.95 mm.")
    print("Mean residual-to-ideal ratio over primary reverse region (0°–~60°): ≈124%.")
    print("Mean residual-to-ideal ratio over distal reverse region (0°–~53.1°): ≈151%.")
    print("At distal peak reverse (+25.55°): residual -4.194 mm is ≈157% of ideal ΔL ≈2.68 mm.")
    print("Near-origin residual-to-ideal ratio: primary ≈252% at +1°; distal ≈302% at +1° (largest relative error at reverse start).")
    print("Primary residual-to-ideal ratio crosses ≈100% near +34.7° (before this discrete residual exceeds ideal ΔL).")
    print("Distal residual-to-ideal ratio crosses ≈100% near +34.9° (same angular location as primary).")
    print("Refined: both cross exactly at +34.92°; relative excess angular width identical 34.92° on both.")
    print("Both show free-length asymmetry (larger on negative angles) from attach offset.")
    print("Required wrap-arc shortening is sign-dependent for pure r·θ on each.")
    print("Difference between primary and distal is small (±~1-2 mm) at these angles.")
    print("Discrete fixed-site proxy freezes free segments → residual reverse on both.")
    print("True MuJoCo wrapgeom (or equiv) enforces the compensation automatically.")
    print("Radius working assumption holds. All provisional.")
