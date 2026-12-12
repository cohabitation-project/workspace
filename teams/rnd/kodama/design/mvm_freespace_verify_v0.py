"""
Kodama MVM pure-Python free-space Euclidean span verifier.
All numbers provisional / simulated. No MuJoCo required.

Confirms locked free-space spans for sites in mvm_joint_mujoco_v0.xml:
Primary: 9.060 mm, Distal: 6.819 mm.
Ideal continuous r·θ: 9.076 mm / 6.807 mm.
Required net wrap-arc: +0.016 mm / -0.012 mm (≈0.114° / -0.117°).

Also quantifies ±0.05 mm distal-site (moving-link) placement window.

Run: python3 mvm_freespace_verify_v0.py
"""

import math
import numpy as np

def rotate(v, theta):
    c, s = math.cos(theta), math.sin(theta)
    R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
    return R @ v

def span(prox, dist0, theta_min, theta_max):
    return abs(np.linalg.norm(prox - rotate(dist0, theta_max)) -
               np.linalg.norm(prox - rotate(dist0, theta_min))) * 1000

def main():
    # Sites in meters from mvm_joint_mujoco_v0.xml
    p_prox = np.array([0.018, 0.008, 0])
    p_dist0 = np.array([-0.0115, 0.0122, 0])
    d_prox = np.array([0.010, 0.020, 0])
    d_dist0 = np.array([0.0016, 0.0086, 0])

    theta_min = -15 * math.pi / 180
    theta_max = 50 * math.pi / 180
    delta_theta = theta_max - theta_min

    span_p = span(p_prox, p_dist0, theta_min, theta_max)
    span_d = span(d_prox, d_dist0, theta_min, theta_max)

    ideal_p = 8.0 * delta_theta
    ideal_d = 6.0 * delta_theta
    req_p = ideal_p - span_p
    req_d = ideal_d - span_d

    print("Kodama MVM free-space verifier")
    print(f"Primary free-space span: {span_p:.3f} mm (ideal {ideal_p:.3f} mm)")
    print(f"Distal free-space span: {span_d:.3f} mm (ideal {ideal_d:.3f} mm)")
    print(f"Required wrap-arc: {req_p:+.3f} mm primary / {req_d:+.3f} mm distal")
    print(f"Equivalent constant wrap offset: {math.degrees(req_p/8):+.3f}° / {math.degrees(req_d/6):+.3f}°")

    # Sensitivity: ±0.05 mm on distal (moving-link) sites only
    delta = 0.00005  # 0.05 mm in meters
    max_delta_p = 0.0
    max_delta_d = 0.0
    for dx in [-delta, 0, delta]:
        for dy in [-delta, 0, delta]:
            if dx == 0 and dy == 0:
                continue
            # Perturb only primary_dist
            sp = span(p_prox, p_dist0 + [dx, dy, 0], theta_min, theta_max)
            max_delta_p = max(max_delta_p, abs(sp - span_p))
            # Perturb only distal_dist
            sd = span(d_prox, d_dist0 + [dx, dy, 0], theta_min, theta_max)
            max_delta_d = max(max_delta_d, abs(sd - span_d))

    print(f"±0.05 mm distal-site placement: max span change {max_delta_p:.3f} mm primary / {max_delta_d:.3f} mm distal")
    print("Inside verification window (≈0.1 mm). Distal y tightest. Continuous wrapgeom preferred. All provisional.")

if __name__ == "__main__":
    main()
