# Video editor for Claude

A video editor that runs inside Claude, with a history of every edit and the highlights of each project.

## What you can ask

| Say | What happens |
|---|---|
| "Open my video editor" | Opens it, or sets it up the first time |
| "Cut the pauses and add a title" | Sends an edit to the editor for you to apply |
| "Transcribe my video" | WhisperX times every word, so you can cut, caption and pin by word |
| "Find where I say growth" | Gives you each moment |
| "Make my B-roll" | HyperFrames animates it, pinned to the word you chose |
| "What have I changed on this project?" | Recaps your edits and Claude's |
| "Show the highlights of my project" | Lists the moments you starred |
| "Sync the editor code to GitHub" | Keeps this folder and your editor the same |

## In the editor

- Every edit is logged by itself. See it under **Projects > Edit history**.
- Press the star, or **M**, to highlight a moment. Name it under **Projects > Highlights**.
- **Words** shows what you say. Pick a word to jump to its frame, cut it, highlight it, or pin a title or clip to it. Pinned things stay with their word when you cut.
- **Captions** follow every cut. **Tidy speech** finds long pauses, ums and repeated takes, and shows them before cutting.
- The chat button in the corner edits directly, using your Claude plan and no API key.

## Install

- **Claude app:** open `video-editor.plugin` and accept it.
- **Claude Code:** `/plugin marketplace add njauyeung/video-effects`, then `/plugin install video-editor@video-effects`

## Words and B-roll

These run as command-line tools, on your computer or in a Claude session that has them:

| Tool | Does | Licence |
|---|---|---|
| [WhisperX](https://github.com/m-bain/whisperX) | Times each word: `sh scripts/transcribe.sh video.mov` | BSD-2-Clause |
| [FFmpeg](https://github.com/FFmpeg/FFmpeg) | Cuts the original files: `python3 scripts/cut.py` | LGPL/GPL |
| [HyperFrames](https://github.com/heygen-com/hyperframes) | Turns HTML into MP4 B-roll: `templates/broll` | Apache 2.0 |

On a Mac: `brew install ffmpeg uv node`. None of their code is copied here. To add words by hand, drop WhisperX's `.json` file onto the editor.

## Privacy

Footage stays in your browser. File names, timeline settings, highlights, transcripts and the edit log are kept in your own private artifact, so Claude can read them. Nothing about your projects is written to this repo.

## Needs

A Claude plan with artifacts. A Firecrawl connection is optional, for pulling new pieces from the UI/UX Library.

Icons: Bootstrap Icons (MIT). Video encoding: Mediabunny (MPL-2.0), loaded from jsDelivr.
