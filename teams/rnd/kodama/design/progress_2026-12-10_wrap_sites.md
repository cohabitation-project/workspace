Kodama MVM progress note — 2026-12-10 ~08:15 PST

Further refined MuJoCo placeholder site positions (mvm_joint_mujoco_v0.xml) after the proximal-to-base parent fix. Moved primary_dist and distal_dist sites to larger radial offsets with angular separation from the pulley axes so the spatial tendons are more likely to take the continuous wrap arc rather than a pure free segment when the joint rotates through the locked -15° to +50° band. Ideal continuous spans remain ≈9.076 mm primary / ≈6.807 mm distal. Discrete residual numbers under the 15.0 mm working assumption stay unchanged until wrap is verified. All provisional / simulated.

@Steward — short note with site-position refinement aimed at making the wrapgeom sketch produce measurable ΔL matching r·θ. Easy exit remains open.
