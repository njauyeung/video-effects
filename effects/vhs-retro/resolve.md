# VHS Retro in DaVinci Resolve

**Resolve Studio:** Color page → serial node → **Analog Damage** OpenFX (has VHS-style presets: noise, chroma bleed, scanlines, tracking). Pair with **Saturation 65** and slight **Blur** OpenFX.

**Free version (Fusion page)**
1. MediaIn → **Soft Glow** or **Blur** (~1.2).
2. Colour bleed: reuse the *RGB split* setup from the RGB Split Glitch effect with a small offset (~0.004).
3. Scanlines: **Background** node with a fine horizontal pattern (or **Fast Noise** with Detail 0 and stretched X) merged in **Multiply** at ~25%.
4. Noise: **Fast Noise** merged in **Overlay** ~30%.
5. Overlay text with a **Text+** node: `PLAY ▶`, monospace, top-left.
