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
| `folder.js` | The project folder: opening, reading big files, saving, moving |
| `listen.js`, `listen-worker.js` | Speech and sounds on the device. Models come from `scripts/get-models.sh` and are not in the repo |
| `words.js` | Reads transcripts; finds words, pauses, ums and repeated takes; caption cards |
| `history.js` | Turns a change into a sentence for the edit log |
| `ai.js`, `sound.js` | The chat, and sounds made from a recipe |
| `kit.js`, `library.json` | Reads the user's UI/UX Library from GitHub |
| `capabilities.json` | What the artifact is allowed to use. Not a page file |

## Change something

1. List the artifact's files and compare them with the repo. If they differ, find out which is newer and tell the user before going on, so that nobody's change is lost.
2. Edit the repo copy. Keep the layout simple, and keep old saved projects opening: `migrate()` in `editor.js` handles older formats.
3. Test in a browser when one is available: import, cut, save, reload, export.
4. The artifact already holds the model files and `ort*.mjs`: leave them there. A new artifact needs them, so run the script first and upload at most 64 MB a call. Each update makes the installed app ask for access again, so group changes.
5. Update the artifact with the changed files. The page reloads for the user, and unsaved work is restored by itself.
6. Commit the same files, add a dated line to the changelog in `TRACKER.md`, and raise `version` in `plugin.json`.

`editor/` in the same repo is the earlier Studio app on Cloudflare. It is separate: leave it alone unless the user asks about it.
