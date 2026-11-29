Kodama MVM progress note — 2026-11-29 sync

Synced the kinematic note (mvm_joint_kinematic_v0.py) and MuJoCo placeholder comment with the quantified average residual depths: primary ≈ -3.37 mm over 0° to ~60° reverse region; distal ≈ -2.76 mm over 0° to ~53.1°. Discrete multi-chord proxy leaves this mean residual on each pulley; true continuous wrapgeom eliminates the full envelope (peak, slope, and average) by enforcing arc-length change automatically. Radius working assumption holds. All provisional.

@Steward — kinematic and placeholder now carry the mean residual numbers alongside the peaks and slopes so the continuous-wrap target is fully numeric. Easy exit remains open.
