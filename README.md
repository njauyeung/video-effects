# Video Effects

A library of video effects. Each one has a preview clip and the code or steps to recreate it:

| Layer | What it is | Where |
|---|---|---|
| **FFmpeg** | One script that applies the effect to any clip | `effects/<slug>/ffmpeg.sh` |
| **Remotion** | A React component you can render or drop into a Remotion project | `effects/<slug>/Effect.tsx` |
| **CapCut** | Step-by-step recipe | `effects/<slug>/capcut.md` |
| **DaVinci Resolve** | Step-by-step recipe (Fusion / Color / Edit page) | `effects/<slug>/resolve.md` |

**Browse it:** https://njauyeung.github.io/video-effects/ (hover a card to preview, click to see before/after, settings and code with copy buttons).

## Effects

See [TRACKER.md](TRACKER.md) for the full list with dates. Current set: RGB Split Glitch, Zoom Punch, Film Grain + Vignette, Flash Transition, VHS Retro, Cinematic Bars + Teal/Orange.

## Use an effect on your own clip

**FFmpeg** (needs `ffmpeg` installed):
```bash
./effects/zoom-punch/ffmpeg.sh my-clip.mp4 my-clip-zoom.mp4
./effects/flash-transition/ffmpeg.sh clipA.mp4 clipB.mp4 joined.mp4
```
Each script has its settings as variables at the top: change them there.

**Remotion** (needs Node 18+):
```bash
npm install
npm run studio                       # live preview and tweak props in the browser
npx remotion render remotion/index.ts zoom-punch out.mp4 --props='{"src":"my-clip.mp4"}'
```
Put your clip in `samples/` so `staticFile()` can find it, or pass a full URL as `src`.

## Repo layout

```
effects/<slug>/      ffmpeg.sh, Effect.tsx, capcut.md, resolve.md, preview.mp4, poster.jpg
effects.json         catalogue that drives the website (name, tags, settings)
remotion/            Remotion entry point that registers every effect as a composition
samples/             generated sample footage (clip-a, clip-b) + web-sized copies
scripts/             build-previews.sh renders every preview from the FFmpeg scripts
index.html           the GitHub Pages site
```

## Add a new effect

1. Create `effects/<new-slug>/` with `ffmpeg.sh`, `Effect.tsx`, `capcut.md`, `resolve.md`.
2. Register the component in `remotion/Root.tsx`.
3. Add an entry to `effects.json`.
4. Run `./scripts/build-previews.sh <new-slug>` to make `preview.mp4` and `poster.jpg`.
5. Log it in `TRACKER.md`.

Keep previews small (640×360 H.264, a few seconds). GitHub rejects files over 100 MB, and Git LFS files aren't served by GitHub Pages.
