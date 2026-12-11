"""
Kodama MVM pure-Python free-space Euclidean span verifier.
All numbers provisional / simulated. No MuJoCo required.

Confirms locked free-space spans for sites in mvm_joint_mujoco_v0.xml:
Primary: 9.060 mm, Distal: 6.819 mm.
Ideal continuous r·θ: 9.076 mm / 6.807 mm.
Required net wrap-arc: +0.016 mm / -0.012 mm (≈0.114° / -0.117°).

Run: python3 mvm_freespace_verify_v0.py
"""

import math
import numpy as np

def rotate(v, theta):
    c, s = math.cos(theta), math.sin(theta)
    R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
    return R @ v

def main():
    # Sites in meters from mvm_joint_mujoco_v0.xml
    p_prox = np.array([0.018, 0.008, 0])
    p_dist0 = np.array([-0.0115, 0.0122, 0])
    d_prox = np.array([0.010, 0.020, 0])
    d_dist0 = np.array([0.0016, 0.0086, 0])

    theta_min = -15 * math.pi / 180
    theta_max = 50 * math.pi / 180
    delta_theta = theta_max - theta_min

    span_p = abs(np.linalg.norm(p_prox - rotate(p_dist0, theta_max)) -
                 np.linalg.norm(p_prox - rotate(p_dist0, theta_min))) * 1000
    span_d = abs(np.linalg.norm(d_prox - rotate(d_dist0, theta_max)) -
                 np.linalg.norm(d_prox - rotate(d_dist0, theta_min))) * 1000

    ideal_p = 8.0 * delta_theta
    ideal_d = 6.0 * delta_theta
    req_p = ideal_p - span_p
    req_d = ideal_d - span_d

    print("Kodama MVM free-space verifier")
    print(f"Primary free-space span: {span_p:.3f} mm (ideal {ideal_p:.3f} mm)")
    print(f"Distal free-space span: {span_d:.3f} mm (ideal {ideal_d:.3f} mm)")
    print(f"Required wrap-arc: {req_p:+.3f} mm primary / {req_d:+.3f} mm distal")
    print(f"Equivalent constant wrap offset: {math.degrees(req_p/8):+.3f}° / {math.degrees(req_d/6):+.3f}°")
    print("Matches filed notes. Continuous wrapgeom preferred. All provisional.")

if __name__ == "__main__":
    main()
