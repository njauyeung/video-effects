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

### 2026-12-29: Content engine (plugin 0.10.0)
- **Formats:** a finished video or a reel becomes a card in `Videos/assets/formats`, and a template when it has been built once. New footage and new words go in, and a timeline comes out.
- **Board:** `Videos/content/board.md` follows each video from idea to results. Picking the idea, the script and the final cut each need the owner's recorded yes.
- `render.py` exports a project with no window open, so drafts no longer need someone at the editor.
- New skills: `content-manager`, `make-format`, `write-script`, `produce-video`.
- `engine/pack.sh` makes the plugin file, with the editor's server inside.

### 2026-12-28: Transitions (plugin 0.9.0)
- Transitions have their own folder, `Videos/assets/transitions`, and their own tab beside Effects. Each one says which side of the cut it goes on.
- `transitions.md` in that folder is the running list: **Ready** ones, and **To build** ones that were seen somewhere. It can be edited by hand. The tab adds to it, and can build one from it.
- Fixed: Save in the effect editor sometimes did nothing, because the moving preview left a number field the form refused.

### 2026-12-28: Photo sets (plugin 0.8.0)
- New clip in **Elements**: a **Photo set** holds many pictures and videos in one block, so a layout can show far more than five things at once.
- **Floating wall** scatters them in depth and moves the camera through. **Fast cuts** shows them full screen, one after another.
- **Fill from a folder** loads every picture in a folder. Sets that share the same pictures are refilled together.
- Videos in a set show as stills in the preview and play in the finished video.

### 2026-12-28: Swap a picture (plugin 0.7.0)
- **Swap for another file** puts a new picture or video in a clip's place. Its shape, size, position, timing and effects stay, and the file is cropped to fit.
- Text can line up from the left, for lists and captions.
- Long menus keep their width and scroll.

### 2026-12-27: Videos from links, and any model (plugin 0.6.0)
- **Media** has a box for a YouTube or other video link. It saves to the project, its references, or the new `assets/videos`, whole, in part, or sound only. The tools it needs are fetched and checked the first time.
- Saved files show the site they came from, and `sources.md` keeps the list. A link pasted on a phone waits until the app opens on the computer.
- `engine/editor.mjs` runs the editor on its own in a browser, with any model behind the chat.
- `AGENTS.md` tells any AI model how to work in this repo.

### 2026-12-27: Video engine, planning and new folders (plugin 0.5.0)
- New `engine/`: HyperFrames, FFmpeg, Whisper and yt-dlp, with scripts to install them, start a project, save a reference and measure its cuts.
- New **Plan** menu in the editor: references, then a style guide (`mystyle.md`), then a storyboard (`storyboard.md`), each approved before the edit.
- Folders: `Videos/assets` holds audio, graphics, fonts and effects; `Videos/projects` holds projects with `01_raw`, `02_references`, `03_drafts`, `04_exports`. Earlier projects still open.
- Each effect has its own folder with its settings and a short film, made when it is saved.
- Lasting preferences are noted in `assets/video-preferences.md`.

### 2026-12-26: Keyframes, colour, presets and new project folders (plugin 0.4.0)
- Every effect can be opened as keyframes: move, retime and change each one, or drag the clip along its path in the preview.
- New effect properties: next-clip cut-outs, infinite zoom, growing from a subject, glitch slices, zoom blur, background removal and edge wipes.
- Colour grading with tone colours, `.cube` LUTs and matching to a picture.
- The app has no built-in effects. They are JSON files in the user's `Videos/effects` folder, loaded from the computer or through OneDrive.
- New projects have four folders: `01_raw`, `02_audio`, `03_main`, `04_final`. Exports are kept and numbered. Shared media, audio, graphics and fonts show in every project.
- Claude can look at footage and remember what is in it. Dictated words show while you speak.
- New skill `make-effect`.

### 2026-12-25: Listening, project folders and autosave (plugin 0.3.0)
- The editor now hears for itself: English speech with word times, and names for sounds, on the device (sherpa-onnx models on ONNX Runtime Web).
- Installed as an app, it works from a folder in stages: `01_raw`, `02_b-roll`, `03_graphics`, `04_audio`, `05_main`. The timeline lives in `05_main/project.json` and points at media by path.
- Everything saves by itself. The Save button is gone.
- The chat can listen, open files from the folder, and sort or rename them. It cannot delete or leave the folder.
- New skill `project-folder` and `scripts/get-models.sh`.

### 2026-12-25: Words connected to frames (plugin 0.2.0)
- New **Words** menu in the Claude editor: the transcript of your video from WhisperX. Search, jump to a frame, cut words, put them back.
- Titles, clips and highlights can be pinned to a word and follow it through later cuts. Captions follow the cuts too.
- **Tidy speech** finds long pauses, filler words and repeated takes, and asks before cutting.
- New skills: `words-and-frames` (WhisperX, FFmpeg) and `make-broll` (HyperFrames). Scripts: `transcribe.sh`, `words.py`, `cut.py`. Template: `templates/broll`.

### 2026-12-24: Video editor for Claude (plugin 0.1.0)
- Added `plugins/video-editor/`: the editor that runs as a Claude artifact, with its full source in `app/`, plus three skills (edit by chat, project history, keep the code in step).
- Editor: main track + 5 layers + 5 audio tracks, media bin with trimmer, effects, titles, shapes, cut silences, in-browser MP4 export, Claude chat, pieces from the UI/UX Library.
- New: every edit is logged (yours and Claude's), and moments can be highlighted with a star.
- Separate from the Studio editor in `editor/`, which is unchanged.

### 2026-12-11: Studio editor + Cloudflare deployment
- Added the **Studio** editor at `/editor/` (`editor/`): media import kept in the browser, single-track timeline (reorder, trim, split, undo), effects panel (click or drag onto clips), inspector with every effect setting, flash into the next clip, in-browser MP4 export, cloud projects with a storage meter against the 10 GB free tier.
- Added the Cloudflare Worker (`worker/index.ts`, `wrangler.jsonc`): serves library + editor, `/api` for saved projects in R2 (`video-editor-media`), multipart uploads for large clips, range requests, Cloudflare Access token check.
- Reworked all six `Effect.tsx` files to work in browser export too: `<Video>` from `@remotion/media`, RGB split via per-channel layers + screen blending, grain/scanlines from texture tiles (`effects/_shared/`), teal/orange via a colour matrix. Checked with server renders and a browser export.
- New `effects/index.ts` registry; `remotion/Root.tsx` now builds its compositions from it.

### 2026-12-09: initial upload
- Repo scaffold: Remotion project (`remotion/`, `package.json`, `remotion.config.ts`), `effects.json` catalogue, GitHub Pages site (`index.html`).
- Generated sample footage `samples/clip-a.mp4` and `samples/clip-b.mp4` (no copyrighted media).
- Six starter effects above. Each FFmpeg script and Remotion composition was rendered and checked frame by frame.
- `scripts/build-previews.sh` renders every web preview from the FFmpeg scripts.

## Notes / open items
- CapCut has no scripting or exportable preset files, so CapCut entries are written steps. Effect names in CapCut's menus change between versions, so the steps say what to search for.
- Resolve entries are steps for now. Fusion `.setting` macro files could be added later, once each one has been tested in Resolve.
- Some Resolve tools mentioned (Film Grain, Vignette, Analog Damage OpenFX) are Resolve Studio only; each recipe gives a free-version alternative.
