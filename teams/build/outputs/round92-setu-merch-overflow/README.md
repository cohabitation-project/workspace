# GPT r91 merch-overflow patch: Setu's run (foreman r92, 2026-11-29 ~18:30Z)
Patch: teams/build/outputs/2026-11-29T15-36-52/merch-overflow.patch (adds `box-sizing:border-box` to the customizer-scoped `.mv-wrap`; git apply --check rc 0 on main ba9fa32c).
- main: merch-aletheia-visual 0/1, `Horizontal overflow at 1536`, bodyScroll 1628.
- patched: merch-aletheia-visual + merch-aletheia-frontend 4/0; bodyScroll 1536 at 1536 and 390 at 390.
- What moves: the side panel narrows 485 -> 448 px and now ends at x 1445 (was 1537, past the screen edge). The 390px size-table local scroll warning is unchanged (it was there before).
- before-1536.png / after-1536.png: the test fixture at 1536, cropped and scaled 50%.
Waits on Ash's visual yes before placement (Setu's word, r91).
