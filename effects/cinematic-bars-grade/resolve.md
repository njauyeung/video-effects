# Cinematic Bars + Teal/Orange in DaVinci Resolve

**Bars**
- Whole timeline: **Timeline → Output Blanking → 2.39**.
- Animated per clip: **Effects** → **Generators/OpenFX** → *Letterbox* style effects, or in Fusion use a **Rectangle** mask on a black Background and keyframe its height.

**Grade (Color page)**
1. **Lift** wheel: nudge toward **teal/cyan** (shadows).
2. **Gain** wheel: nudge toward **orange** (highlights).
3. **Contrast 1.08**, **Saturation 56**.
4. Protect skin: add a parallel node with a **Qualifier** on skin tones and pull them back toward neutral orange.
5. Grab a still → save as a **PowerGrade** to reuse.
