---
name: project-folder
description: This skill should be used when the user wants to set up, sort or check the folder a video project lives in - "set up a project folder", "sort my footage", "what's in my video folder", "open my project from OneDrive", "why is a file missing".
---

# The project folder

| Folder | Holds |
|---|---|
| `01_raw` | Raw footage |
| `02_b-roll` | B-roll, including clips made with HyperFrames |
| `03_graphics` | Pictures and graphics |
| `04_audio` | Music, voice, sound effects |
| `05_main` | `project.json` (the whole timeline) and `words/` (transcripts) |

Subfolders inside a stage are fine. Paths in `project.json` are relative, so the folder can move, sync through OneDrive and open on another computer.

## Work on it

- With the folder reachable from this session, read and sort it directly. Otherwise read `folder` in the editor's `live/state`, or ask the chat inside the editor to do it.
- **Set up:** make the five folders. Leave files that are already there where they are unless the user asks to sort them.
- **Sort:** show the list of moves first when there are more than a few. Move by what a file is: camera footage to `01_raw`, cutaways to `02_b-roll`, pictures to `03_graphics`, sound to `04_audio`. Never overwrite, delete or change an extension.
- **After moving a used file**, change its `path` under `files` in `project.json`, with the editor closed. If the editor is open, move files through its chat instead, which keeps the paths right.
- **Missing files:** compare the paths under `files` with what is in the folder. A file with the same name and size elsewhere in the folder is found by the editor itself.
- **New B-roll** can be saved straight into `02_b-roll`; the editor shows it after pressing refresh in Media.

## `project.json`

`{ app: "video-editor", format: 1, id, name, saved, files: { media id: { path, kind, size, seconds } }, doc: { name, ratio, clips, media, marks, off }, history: [...] }`. The clip format is in the `edit-video` skill. Edit it by hand only when the editor is closed, and keep a copy. If the editor finds that the file changed under it, it asks the user which version to keep.
