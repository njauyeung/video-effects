---
name: project-folder
description: This skill should be used when the user wants to start, set up, sort or check the folders their videos live in - "start a new video project", "set up a project folder", "sort my footage", "what's in my video folder", "open my project from OneDrive", "add this to my shared sounds", "why is a file missing".
---

# Folders

One `Videos` folder, usually in OneDrive, holds every project and what they share.

| In `Videos` | Holds |
|---|---|
| `media`, `audio`, `graphics`, `fonts` | Things any project can use. The editor lists them in Media and copies one into the project when it is used |
| `effects` | One JSON file for each effect or colour preset, plus example videos. The editor loads them all |
| `<project name>` | One folder for each project |

| In a project | Holds |
|---|---|
| `01_raw` | Footage, photos, graphics and B-roll |
| `02_audio` | Music, voice, sound effects |
| `03_main` | `project.json` (the whole timeline) and `words/` (transcripts and what was seen in each clip) |
| `04_final` | Every export, numbered: `Winter trip v1.mp4`, `v2` |

Projects made before 0.4.0 have five stages with `05_main`. They still open and keep their folders; do not convert one unless asked.

## Work on it

- **New project:** make `Videos/<name>` with the four folders. The editor does this from Projects > New project. Do not use the name of a shared folder.
- **OneDrive from inside Claude:** the page finds the folder through the document `live/onedrive` in the artifact's database: `{ drive, videos, effects, name }`, the OneDrive drive id and the ids of the `Videos` and `effects` folders. Write it once when setting the editor up for a user.
- With the folder reachable from this session, read and sort it directly. Otherwise read `folder` in the editor's `live/state`, or ask the chat inside the editor.
- **Sort:** show the list of moves first when there are more than a few. Never overwrite, delete or change an extension.
- **After moving a used file**, change its `path` under `files` in `project.json`, with the editor closed. If the editor is open, move files through its chat, which keeps the paths right.
- **Missing files:** compare the paths under `files` with what is there. The editor finds a file with the same name and size elsewhere in the project by itself.

## `project.json`

`{ app: "video-editor", format: 1, id, name, saved, files: { media id: { path, kind, size, seconds } }, doc: { name, ratio, clips, media, marks, off }, history: [...] }`. The clip format is in the `edit-video` skill. Edit it by hand only when the editor is closed, and keep a copy. If the file changed under the editor, it asks the user which version to keep.
