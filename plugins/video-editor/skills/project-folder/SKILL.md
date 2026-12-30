---
name: project-folder
description: This skill should be used when the user wants to start, set up, sort or check the folders their videos live in - "start a new video project", "set up a project folder", "sort my footage", "what's in my video folder", "open my project from OneDrive", "add this to my shared sounds", "why is a file missing".
---

# Folders

One `Videos` folder, usually in OneDrive:

| In `Videos` | Holds |
|---|---|
| `assets/audio`, `assets/videos`, `assets/graphics`, `assets/fonts` | Things any project can use. The editor lists them in Media and copies one into the project when it is used |
| `assets/transitions/<name>` | The same for each transition. `transitions.md` beside them lists every one: Ready, or To build |
| `assets/effects/<name>` | One folder for each effect or colour preset: `<name>.json` and `<name>.mp4`, a short film of it |
| `assets/formats/<name>` | A video's shape to use again. See the `make-format` skill |
| `content` | The plan, the board and the scripts. See the `content-manager` skill |
| `assets/video-preferences.md` | What the user likes, one dated entry each. Read it before planning a video |
| `projects/<name>` | One folder for each project |

| In a project | Holds |
|---|---|
| `01_raw` | Footage, sound, pictures and B-roll |
| `02_references` | Videos and screenshots with the look to match. Never footage unless asked |
| `03_drafts` | `project.json` (the whole timeline), `mystyle.md`, `storyboard.md`, `words/` (transcripts and what was seen), first cuts |
| `04_exports` | Finished videos, numbered: `Winter trip v1.mp4`, `v2` |

Projects made with earlier folders (`03_main` or `05_main`) still open and keep them. Do not convert one unless asked.

## Work on it

- **A video from a link:** paste it in the editor under Media, or give it to the editor's chat. It saves on the user's computer, so a link pasted on a phone waits in `live/links` until the installed app opens. `sources.md` beside the files notes where each came from.
- **New project:** make `Videos/projects/<name>` with the four folders. The editor does this from Projects > New project.
- **The order of work**, with its two approvals, is in `engine/README.md` at the top of the repo: references, style guide, storyboard, edit.
- **OneDrive through the connector:** the page finds the folder through the document `live/onedrive` in the artifact's database: `{ drive, path, homes }`, the drive id, where `Videos` is from the top of the drive, and folders made outside the editor as `{ project id: { name } }`.
- With the folder reachable from this session, read and sort it directly. Otherwise read `folder` in the editor's `live/state`, or ask the chat inside the editor.
- **Sort:** show the list of moves first when there are more than a few. Never overwrite, delete or change an extension.
- **After moving a used file**, change its `path` under `files` in `project.json`, with the editor closed. If the editor is open, move files through its chat, which keeps the paths right.
- **Missing files:** compare the paths under `files` with what is there. The editor finds a file with the same name and size elsewhere in the project by itself.

## `project.json`

`{ app: "video-editor", format: 1, id, name, saved, files: { media id: { path, kind, size, seconds } }, doc: { name, ratio, clips, media, marks, off }, history: [...] }`. The clip format is in the `edit-video` skill. Edit it by hand only when the editor is closed, and keep a copy. If the file changed under the editor, it asks the user which version to keep.
