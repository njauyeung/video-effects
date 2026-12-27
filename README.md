# Video Effects

A library of video effects. Each one has a preview clip and the code or steps to recreate it:

| Layer | What it is | Where |
|---|---|---|
| **FFmpeg** | One script that applies the effect to any clip | `effects/<slug>/ffmpeg.sh` |
| **Remotion** | A React component you can render or drop into a Remotion project | `effects/<slug>/Effect.tsx` |
| **CapCut** | Step-by-step recipe | `effects/<slug>/capcut.md` |
| **DaVinci Resolve** | Step-by-step recipe (Fusion / Color / Edit page) | `effects/<slug>/resolve.md` |

**Browse it:** https://njauyeung.github.io/video-effects/ (hover a card to preview, click to see before/after, settings and code with copy buttons).

**Studio (editor):** the same library plus a browser-based video editor, deployed on Cloudflare at `/editor/`. See [Studio](#studio-editor) below.

**Video editor:** a separate, newer editor you can edit with by chatting. It keeps a history of every edit and the highlights of each project, and saves videos from a link. It runs as a Claude plugin, or on its own with any model: `node engine/editor.mjs "/path/to/Videos"`. See [plugins/video-editor](plugins/video-editor/README.md).

## Video engine

How a video goes from footage to export, and the tools behind it. See [engine](engine/README.md) for the folders, the steps and the scripts.

| Job | Tool |
|---|---|
| Motion graphics | [HyperFrames](https://github.com/heygen-com/hyperframes) |
| Cuts and exports | [FFmpeg](https://github.com/FFmpeg/FFmpeg) |
| Captions | [Whisper](https://github.com/openai/whisper), timed to each word with [WhisperX](https://github.com/m-bain/whisperX) |
| References | [yt-dlp](https://github.com/yt-dlp/yt-dlp) |

Install them with `sh engine/setup.sh`. AI models should start with [AGENTS.md](AGENTS.md).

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

## Studio (editor)

A video editor that runs in the browser and uses this library's effects.

- **Media:** import or drop clips. They are kept privately in the browser (Origin Private File System) and are never uploaded unless you save the project.
- **Timeline:** drag to reorder, drag edges to trim, `S` split, `Delete` remove, `Space` play, `Ctrl/Cmd+Z` undo.
- **Effects:** drag any effect onto a clip, or select a clip and click. Every setting is editable in the Inspector. Flash Transition goes on the cut into the next clip.
- **Export:** renders on your own computer with `@remotion/web-renderer` (MP4/H.264, falling back to WebM). No server cost. Use Chrome or Edge (Safari doesn't support the filters).
- **Projects:** *Save to cloud* uploads only the clips used on the timeline plus the timeline itself to Cloudflare R2. The Projects panel shows each saved project's size and how much of the 10 GB free tier is left. Clips a saved timeline no longer uses are deleted from R2 on the next save.

**How it's hosted:** one Cloudflare Worker (`worker/index.ts`, config in `wrangler.jsonc`) serves the library at `/`, the editor at `/editor/` and a small `/api` for saved projects. R2 bucket `video-editor-media` holds saved projects. Cloudflare Access (one-time email code) guards it, and the Worker checks the Access token itself, so the API stays closed even if someone finds the URL.

**Local development**
```bash
npm install
echo 'DEV_ALLOW_UNAUTHENTICATED=true' > .dev.vars   # skip the login check locally
npx wrangler dev                                   # builds, then serves on http://localhost:8787 with a local R2
```

**After Cloudflare Access is set up**, put the team domain and the Application Audience (AUD) tag into `vars` in `wrangler.jsonc` and push. Until then, editing and export work but cloud saving says login isn't set up.

## Repo layout

```
effects/<slug>/      ffmpeg.sh, Effect.tsx, capcut.md, resolve.md, preview.mp4, poster.jpg
effects/_shared/     building blocks shared by the effects (channel split, grain, scanlines, vignette)
effects/index.ts     registry of every effect (used by the editor and Remotion Studio)
effects.json         catalogue that drives the library page (name, tags, settings)
editor/              the Studio editor (Vite + React + Remotion Player)
engine/              tools, scripts and the steps for making a video
plugins/video-editor/ the Claude plugin: skills + the editor's code (`app/`)
.claude-plugin/      lets Claude Code install the plugin from this repo
worker/              Cloudflare Worker: serves the site + /api for saved projects
wrangler.jsonc       Cloudflare config (R2 bucket, Access settings)
remotion/            Remotion Studio entry point that registers every effect as a composition
samples/             generated sample footage (clip-a, clip-b) + web-sized copies
scripts/             build-previews.sh (effect previews), build-site.mjs (copies the library into dist/)
index.html           the library page (GitHub Pages, and / on Cloudflare)
```

## Add a new effect

1. Create `effects/<new-slug>/` with `ffmpeg.sh`, `Effect.tsx`, `capcut.md`, `resolve.md`. Build `Effect.tsx` from the pieces in `effects/_shared/layers.tsx` so it also works in browser export (only `<Video>` from `@remotion/media`, CSS filters, `feColorMatrix` SVG filters, transforms, blend modes, gradients and raster images).
2. Register it in `effects/index.ts` (the editor and Remotion Studio pick it up from there).
3. Add an entry to `effects.json`.
4. Run `./scripts/build-previews.sh <new-slug>` to make `preview.mp4` and `poster.jpg`.
5. Log it in `TRACKER.md`.

Keep previews small (640×360 H.264, a few seconds). GitHub rejects files over 100 MB, and Git LFS files aren't served by GitHub Pages.
