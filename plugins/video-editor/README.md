# Video editor for Claude

A video editor that runs inside Claude, with a history of every edit and the highlights of each project.

## What you can ask

| Say | What happens |
|---|---|
| "Open my video editor" | Opens it, or sets it up the first time |
| "Cut the pauses and add a title" | Sends an edit to the editor for you to apply |
| "What have I changed on this project?" | Recaps your edits and Claude's |
| "Show the highlights of my project" | Lists the moments you starred |
| "Sync the editor code to GitHub" | Keeps this folder and your editor the same |

## In the editor

- Every edit is logged by itself. See it under **Projects > Edit history**.
- Press the star, or **M**, to highlight a moment. Name it under **Projects > Highlights**.
- The chat button in the corner edits directly, using your Claude plan and no API key.

## Install

- **Claude app:** open `video-editor.plugin` and accept it.
- **Claude Code:** `/plugin marketplace add njauyeung/video-effects`, then `/plugin install video-editor@video-effects`

## Privacy

Footage stays in your browser. File names, timeline settings, highlights and the edit log are kept in your own private artifact, so Claude can read them. Nothing about your projects is written to this repo.

## Needs

A Claude plan with artifacts. A Firecrawl connection is optional, for pulling new pieces from the UI/UX Library.

Icons: Bootstrap Icons (MIT). Video encoding: Mediabunny (MPL-2.0), loaded from jsDelivr.
