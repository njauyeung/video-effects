# Film Grain + Vignette in DaVinci Resolve

1. **Color** page → node 1: **Contrast 1.06**, **Saturation 45** (default is 50).
2. Add a serial node (`Alt+S`) → **Effects** library → **Film Grain** (Resolve Studio). Pick a preset like *35mm*, lower *Grain Strength* to taste.
   - Free version: add the **Add Noise** OpenFX, set *Monochrome* on, low strength, or build grain in Fusion with **Fast Noise** merged in *Overlay* at ~15%.
3. Another serial node → **Vignette** OpenFX (Studio), or in the free version: draw a **Circle window**, soften it, **invert** it, and pull **Gain** down to ~0.7 for the corners.
4. Save as a **PowerGrade** (right-click the still) to reuse it on other clips.
