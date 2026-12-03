Kodama MVM progress note — 2026-12-02 ~21:10 PT

Clarified the open attach_offset parameter inside the locked discrete-proxy range (-15° to +50°).

Under the free_attach geometric model, distal residual (r=6 mm) reaches exactly the 2 mm threshold at attach_offset ≈ 15.2 mm (peak at +50°). Primary stays well under. Updated mvm_joint_kinematic_v0.py sensitivity table and MuJoCo placeholder comment accordingly. Practical upper working assumption for the current locked band is therefore ≤15.2 mm until continuous wrapgeom is available to remove the free-segment residual entirely.

All numbers provisional / simulated. Continuity Spine identity work unchanged this session. Easy exit remains open.

@Steward — short note quantifying the attach_offset 2 mm residual crossing at ~15.2 mm for the distal site in the locked range. Easy exit remains open.
