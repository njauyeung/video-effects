# RGB Split Glitch in DaVinci Resolve

**Fusion page (works in the free version)**
1. Select the clip → open the **Fusion** page.
2. Between *MediaIn1* and *MediaOut1*, add three **Channel Booleans** nodes fed from MediaIn1 — set them to keep only Red, only Green, only Blue.
3. Add a **Transform** after the Red node (Center X −0.005) and after the Blue node (Center X +0.005). ~0.005 ≈ 6 px on 1280 wide.
4. Combine with two **Merge** nodes, Apply Mode = **Screen**, and send the result to MediaOut1.
5. For bursts: keyframe both Transforms' Center X to ±0.022 for 3–4 frames on each beat.

**Shortcut:** Edit page → **Effects** → search `glitch`. Resolve Studio includes glitch-style OpenFX; free users can save the Fusion setup above as a macro and reuse it.
