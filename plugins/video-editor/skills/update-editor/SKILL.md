---
name: update-editor
description: This skill should be used when the user wants to change the video editor itself or keep its code on GitHub in step - "add a feature to my video editor", "fix the editor", "sync the editor code to GitHub", "is my editor up to date with the repo".
---

# Update the editor

The code lives in the GitHub repo `njauyeung/video-effects`, in `plugins/video-editor/app`. The artifact titled "Video editor" runs a copy of it. Keep the two the same.

## Files

| File | What it holds |
|---|---|
| `index.html`, `app.css` | Page and look (Satoshi, near-black, one blue accent, from the UI/UX Library) |
| `editor.js` | Project, media, timeline, settings, export, saving, edit log |
| `effects.js` | Effects engine, text, shapes. No link to the editor, so it can move to another app |
| `grade.js` | Colour grading: settings, LUT files, matching a picture |
| `keys.js` | The keyframe panel |
| `cutout.js`, `cutout-worker.js` | Finds the subject of a picture on the device |
| `plan.js` | References, style guide and storyboard, with approvals |
| `look.js` | Has the model describe stills from a clip |
| `env.js` | The only file that knows which host and model the editor runs with |
| `transitions.js` | Reads and writes the running list of transitions |
| `set.js` | Photo sets: which picture shows where and when, and how a wall or fast cuts are drawn |
| `links.js`, `get-links.sh` | Saves videos from links with yt-dlp, and fetches its tools the first time |
| `folder.js` | Project folders and the shared Videos folder on this computer |
| `cloud.js` | The same Videos folder through the Microsoft 365 connector: new projects, effects, the project file |
| `listen.js`, `listen-worker.js` | Speech and sounds on the device. Models come from `scripts/get-models.sh` and are not in the repo |
| `words.js` | Reads transcripts; finds words, pauses, ums and repeated takes; caption cards |
| `history.js` | Turns a change into a sentence for the edit log |
| `ai.js`, `sound.js` | The chat, and sounds made from a recipe |
| `kit.js`, `library.json` | Reads the user's UI/UX Library from GitHub |
| `capabilities.json` | What the artifact is allowed to use. Not a page file |

## Change something

1. List the artifact's files and compare them with the repo. If they differ, find out which is newer and tell the user before going on, so that nobody's change is lost.
2. Edit the repo copy. Keep the layout simple, and keep old saved projects opening: `migrate()` in `editor.js` handles older formats.
3. The app holds no presets or fonts of the user's. A copy can carry fonts in `fonts/`, listed in `fonts/list.json`; do not commit them. Effects belong in the user's `Videos/assets/effects`, made with the `make-effect` skill.
4. Run it from the repo with `node engine/editor.mjs "/path/to/Videos"`. A new command or yt-dlp option in the app must also be allowed in `engine/editor.mjs`. Test in a browser when one is available: import, cut, save, reload, export.
5. The artifact already holds the model files and `ort*.mjs`: leave them there. A new artifact needs them, so run the script first and upload at most 64 MB a call. Each update makes the installed app ask for access again, so group changes.
6. Update the artifact with the changed files. The page reloads for the user, and unsaved work is restored by itself.
7. Make the plugin file with `sh engine/pack.sh`.
8. Commit the same files, add a dated line to the changelog in `TRACKER.md`, and raise `version` in `plugin.json`.

`editor/` in the same repo is the earlier Studio app on Cloudflare. It is separate: leave it alone unless the user asks about it.
