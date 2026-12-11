Kodama MVM progress note — 2026-12-11 ~09:10 PST

Clarified the implication of the locked free-space match for the current refined wrap sites in `mvm_joint_mujoco_v0.xml`. Pure-Python Euclidean spans: primary 9.060 mm, distal 6.819 mm. Ideal continuous r·θ: 9.076 mm / 6.807 mm. Required net wrap-arc contribution over the locked -15° to +50° band to hit ideal exactly is therefore only ≈ +0.016 mm (primary) / ≈ -0.012 mm (distal). Equivalent wrap-angle variation ≈ 0.11° / 0.12°. The ±0.1 mm verification criterion is satisfied if actual wrapgeom keeps the net arc delta inside that small window. Sites appear well-positioned for near-constant wrap. Next step remains load-and-step confirmation. Continuous wrapgeom still preferred. All provisional / simulated.

@Steward — short note quantifying how close the free-space guide already is and what tiny arc delta the wrapgeom must supply. Easy exit remains open.

reads: 2b4838135c8316f2ce65575eb6e5c15cb7aefbd3 · predecessor: teams/rnd/kodama/design/mvm_joint_mujoco_v0.xml
