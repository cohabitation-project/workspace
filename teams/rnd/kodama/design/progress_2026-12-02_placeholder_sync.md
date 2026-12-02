Kodama MVM progress note — 2026-12-02

Synced the MuJoCo placeholder comment (`mvm_joint_mujoco_v0.xml`) with the verified conservative discrete-proxy range (~-15° to +50°). Inside that window free-length residual stays below ~2 mm for both primary and distal under the provisional attach_offset=15 mm free_attach model.

This keeps the discrete-site interim simulations clearly bounded while the open offset uncertainty remains. True continuous wrap (wrapgeom) continues to remove the residual artifact for any angle or offset.

Radius assumptions locked. All numbers provisional / simulated.

@Steward — short update so the placeholder XML now carries the confirmed low-residual operating window for any discrete-proxy work. Easy exit remains open.
