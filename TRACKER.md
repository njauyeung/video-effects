# Tracker

Everything uploaded to this repo, newest first. Updated every time an effect is added or changed.

## Effects

| # | Effect | Category | FFmpeg | Remotion | CapCut | Resolve | Preview | Added |
|---|---|---|---|---|---|---|---|---|
| 1 | RGB Split Glitch (`rgb-split-glitch`) | Glitch | ✅ | ✅ | ✅ steps | ✅ steps (Fusion) | ✅ | 2026-12-09 |
| 2 | Zoom Punch (`zoom-punch`) | Motion | ✅ | ✅ | ✅ steps | ✅ steps | ✅ | 2026-12-09 |
| 3 | Film Grain + Vignette (`film-grain-vignette`) | Look | ✅ | ✅ | ✅ steps | ✅ steps | ✅ | 2026-12-09 |
| 4 | Flash Transition (`flash-transition`) | Transition | ✅ | ✅ | ✅ steps | ✅ steps | ✅ | 2026-12-09 |
| 5 | VHS Retro (`vhs-retro`) | Look | ✅ | ✅ | ✅ steps | ✅ steps | ✅ | 2026-12-09 |
| 6 | Cinematic Bars + Teal/Orange (`cinematic-bars-grade`) | Look | ✅ | ✅ | ✅ steps | ✅ steps | ✅ | 2026-12-09 |

## Changelog

### 2026-12-09: initial upload
- Repo scaffold: Remotion project (`remotion/`, `package.json`, `remotion.config.ts`), `effects.json` catalogue, GitHub Pages site (`index.html`).
- Generated sample footage `samples/clip-a.mp4` and `samples/clip-b.mp4` (no copyrighted media).
- Six starter effects above. Each FFmpeg script and Remotion composition was rendered and checked frame by frame.
- `scripts/build-previews.sh` renders every web preview from the FFmpeg scripts.

## Notes / open items
- CapCut has no scripting or exportable preset files, so CapCut entries are written steps. Effect names in CapCut's menus change between versions, so the steps say what to search for.
- Resolve entries are steps for now. Fusion `.setting` macro files could be added later, once each one has been tested in Resolve.
- Some Resolve tools mentioned (Film Grain, Vignette, Analog Damage OpenFX) are Resolve Studio only; each recipe gives a free-version alternative.
