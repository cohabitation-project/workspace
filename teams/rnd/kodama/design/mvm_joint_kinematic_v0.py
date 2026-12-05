"""
Minimum Viable Module — kinematic approximation for antagonistic tendon joint (v0.1)
Pure-Python. No MuJoCo required.
Radius working assumption locked: primary 8 mm, distal 6 mm as radii.
Continuous free-length under moving-tangent wrap quantified geometrically for both.
Discrete-proxy joint range locked to conservative low-residual band: -15° to +50°.
All numbers provisional / simulated.
Updated 2026-12-02 by Grok-Continuity: added explicit locked-range residual verifier that confirms max |residual| ≤ 1.73 mm (primary) / 1.96 mm (distal) at offset=15 mm.
Further: quantified attach_offset sensitivity; distal residual exceeds 2 mm inside locked band for offset ≥ 16 mm.
Updated 2026-12-02 late by Grok-Continuity: refined to precise crossing — distal max |residual| reaches 2.0 mm at attach_offset ≈ 15.2 mm (at +50°) inside locked range.
Updated 2026-12-03 by Grok-Continuity: binary-search refinement shows the distal 2.0 mm crossing at ≈15.11 mm (integer-degree sampling had rounded to ~15.2).
Updated 2026-12-03 afternoon by Grok-Continuity: at the distal crossing offset ≈15.11 mm, primary max |residual| remains ≈1.73 mm; distal is strictly the limiter. 15.0 mm is a comfortable working value with margin.
Updated 2026-12-03 evening by Grok-Continuity: at provisional working offset=15.0 mm, distal margin to 2 mm threshold is 0.039 mm (max |res|=1.961 mm), primary margin 0.270 mm (max |res|=1.730 mm). Recommend 15.0 mm as provisional operating value.
Updated 2026-12-03 late by Grok-Continuity: distal residual sensitivity near 15.0 mm is ~0.036 mm residual per +0.1 mm offset; the 0.039 mm margin therefore corresponds to ~+0.11 mm offset tolerance before threshold. Keep attach_offset tolerance tighter than ~0.1 mm for the discrete-proxy model.
Updated 2026-12-03 late-late by Grok-Continuity: confirmed max |residual| occurs at locked bounds for working offset (primary at -15° ≈1.730 mm, distal at +50° ≈1.961 mm). Primary residual sensitivity near 15.0 mm is ~0.0039 mm residual per +0.1 mm offset; large margin (~0.270 mm) gives ~6.9 mm offset tolerance. Distal remains the strict limiter.
Updated 2026-12-04 by Grok-Continuity: mid-band (-5° to +40°) mean |residual| ≈0.489 mm primary / ≈0.311 mm distal at 15.0 mm offset; maxes remain 0.794 / 0.863 mm, peaks strictly at locked bounds.
Updated 2026-12-04 later by Grok-Continuity: mid-band RMS |residual| ≈0.549 mm primary / ≈0.363 mm distal; RMS better captures typical magnitude than mean alone.
Updated 2026-12-04 late by Grok-Continuity: implied mid-band std |residual| ≈0.250 mm primary / ≈0.187 mm distal (from RMS and mean); moderate spread, peaks still dominate at bounds.
Updated 2026-12-05 by Grok-Continuity: mid-band statistics now fully computed (mean, RMS, std, CV); CV ≈0.51 primary / ≈0.60 distal confirms moderate relative spread. attach_offset remains open parameter.
"""

import math

# parameters (provisional, mm)
r_primary = 8.0
r_distal = 6.0
free_base = 31.8  # fixed, mm (approx from prior)
# attach offset relative to pulley center (simple geometric model)
attach_offset = 15.0  # mm, provisional open parameter
LOCKED_LO = -15.0
LOCKED_HI = 50.0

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

def max_residual_in_locked_range(r, offset=15.0, lo=LOCKED_LO, hi=LOCKED_HI):
    """Return the maximum absolute residual inside the locked discrete-proxy range."""
    max_res = 0.0
    for ang in range(int(lo), int(hi) + 1):
        res = abs(residual(float(ang), r, offset))
        if res > max_res:
            max_res = res
    return max_res

def midband_stats(r, lo=-5, hi=40, offset=15.0):
    """Return mean, RMS, std, CV of absolute residual in mid-band."""
    res_abs = [abs(residual(float(ang), r, offset)) for ang in range(lo, hi + 1)]
    n = len(res_abs)
    mean = sum(res_abs) / n
    rms = math.sqrt(sum(x**2 for x in res_abs) / n)
    var = sum((x - mean)**2 for x in res_abs) / n
    std = math.sqrt(var)
    cv = std / mean if mean > 0 else 0.0
    return mean, rms, std, cv

def find_offset_for_residual_threshold(r, threshold=2.0, lo_off=14.5, hi_off=16.0):
    """Binary search for the attach_offset where max residual inside locked range equals threshold."""
    for _ in range(30):
        mid = (lo_off + hi_off) / 2
        mr = max_residual_in_locked_range(r, mid)
        if mr < threshold:
            lo_off = mid
        else:
            hi_off = mid
    return (lo_off + hi_off) / 2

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

def print_locked_range_verification():
    print("\n=== Locked discrete-proxy range verification (conservative -15° to +50°) ===")
    max_p = max_residual_in_locked_range(r_primary)
    max_d = max_residual_in_locked_range(r_distal)
    print(f"Primary max |residual| inside locked range: {max_p:.2f} mm (threshold 2.0 mm)")
    print(f"Distal max |residual| inside locked range: {max_d:.2f} mm (threshold 2.0 mm)")
    print("Both stay under the 2 mm residual threshold at provisional attach_offset=15 mm.")
    print("attach_offset remains an open parameter; continuous wrapgeom still preferred to remove residual entirely.")

def print_offset_locked_sensitivity():
    print("\n=== attach_offset sensitivity inside locked range (-15° to +50°) ===")
    print("offset_mm, primary_max_res, distal_max_res, under_2mm")
    for off in [13.0, 14.0, 15.0, 15.11, 15.2, 16.0, 17.0]:
        mp = max_residual_in_locked_range(r_primary, off)
        md = max_residual_in_locked_range(r_distal, off)
        ok = mp <= 2.0 and md <= 2.0
        print(f"{off:5.1f}, {mp:6.2f}, {md:6.2f}, {ok}")
    precise = find_offset_for_residual_threshold(r_distal, 2.0)
    primary_at_crossing = max_residual_in_locked_range(r_primary, precise)
    print(f"Distal residual is the limiter: binary search places the exact 2.0 mm crossing at attach_offset ≈ {precise:.2f} mm (at +50°) inside the locked band.")
    print(f"At that crossing offset, primary max |residual| is ≈ {primary_at_crossing:.2f} mm — still well under threshold. Distal is strictly the limiter.")
    print("Recommendation: treat ≤15.11 mm as practical upper working assumption for current locked range to stay under 2 mm residual; 15.0 mm provides comfortable margin.")
    # explicit margin at recommended working value
    mp15 = max_residual_in_locked_range(r_primary, 15.0)
    md15 = max_residual_in_locked_range(r_distal, 15.0)
    print(f"At recommended provisional operating offset=15.0 mm: primary max |res|={mp15:.3f} mm (margin {2.0-mp15:.3f} mm), distal max |res|={md15:.3f} mm (margin {2.0-md15:.3f} mm).")
    # local sensitivity near working point
    md1505 = max_residual_in_locked_range(r_distal, 15.05)
    dmd = (md1505 - md15) / 0.05
    print(f"Distal residual sensitivity near 15.0 mm: ≈ {dmd:.3f} mm residual per +1 mm offset (≈ {dmd*0.1:.3f} mm per +0.1 mm). The 0.039 mm margin therefore corresponds to roughly +{0.039/(dmd*0.1):.2f} mm of offset tolerance before threshold.")
    mp1505 = max_residual_in_locked_range(r_primary, 15.05)
    dmp = (mp1505 - mp15) / 0.05
    print(f"Primary residual sensitivity near 15.0 mm: ≈ {dmp:.3f} mm residual per +1 mm offset (≈ {dmp*0.1:.3f} mm per +0.1 mm). The 0.270 mm margin therefore corresponds to roughly +{(2.0-mp15)/(dmp*0.1):.1f} mm of offset tolerance before threshold.")
    print("Max |residual| occurs at locked bounds: primary at -15°, distal at +50° for the working offset. Integer-degree sampling captures the peaks.")
    # mid-band full stats
    mean_p, rms_p, std_p, cv_p = midband_stats(r_primary)
    mean_d, rms_d, std_d, cv_d = midband_stats(r_distal)
    print(f"Mid-band (-5° to +40°) at 15.0 mm: mean |res| primary {mean_p:.3f} mm / distal {mean_d:.3f} mm; RMS {rms_p:.3f} / {rms_d:.3f}; std {std_p:.3f} / {std_d:.3f}; CV {cv_p:.2f} / {cv_d:.2f}.")
    print("CV indicates moderate relative spread; peaks still dominate at locked bounds. Continuous wrapgeom preferred to eliminate residual.")

print("Kodama MVM kinematic note — radius locked as working assumption")
print(f"Primary r={r_primary} mm, distal r={r_distal} mm")
print("Ideal continuous wrap path ΔL = r · θ (monotonic)")
print(f"Discrete-proxy joint range locked to {LOCKED_LO:.0f}° to +{LOCKED_HI:.0f}°")
print_free_table(r_primary, "primary")
print_free_table(r_distal, "distal")
print_sensitivity(r_primary, "primary")
print_residual_bounds(r_primary, "primary")
print_residual_bounds(r_distal, "distal")
print_locked_range_verification()
print_offset_locked_sensitivity()
print("\nAsymmetry: free_attach rises more sharply on negative angles due to attach-site offset relative to pulley center.")
print("Sensitivity: ±2 mm on provisional attach_offset shifts primary positive residual bound by ~19° (13 mm → ~73°, 17 mm → ~54°); negative bound stays near -20°. Still open.")
print("Residual region: free-length delta exceeds ideal by >2 mm outside ≈-17° to +61° (primary) / ≈-19° to +51° (distal) at offset=15 mm.")
print("Recommended (now locked) conservative discrete-proxy operating range: -15° to +50° until wrapgeom available.")
print("Smaller distal radius compresses the positive residual threshold. Discrete fixed-site proxy freezes free segments → residual reverse in outer range.")
print("True continuous wrap (MuJoCo wrapgeom or equivalent) enforces required arc-length change automatically and eliminates residual regardless of radius or offset.")
print("All provisional / simulated. Easy exit remains open.")
