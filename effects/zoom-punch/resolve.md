# Zoom Punch in DaVinci Resolve

1. Edit page → select the clip → **Inspector** → **Transform** → **Zoom**.
2. On the beat: set a keyframe at Zoom 1.0. One frame later: Zoom **1.25**. ~8–10 frames later: Zoom **1.0**.
3. Open the clip's **Keyframes** curve editor (the diamond icon at the clip's corner) → select the middle and last keyframes → right-click → **Ease Out** (or shape the curve so it drops fast, then levels off).
4. Copy the clip → right-click other clips → **Paste Attributes** → Zoom & Position (keyframes) to repeat.

Tip: turn on **Motion Blur** in the Inspector (Studio) or render the zoom in Fusion with a Transform + Motion Blur for a smoother hit.
