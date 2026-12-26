# Video editor for Claude

A video editor that runs inside Claude, with a history of every edit and the highlights of each project.

## What you can ask

| Say | What happens |
|---|---|
| "Open my video editor" | Opens it, or sets it up the first time |
| "Cut the pauses and add a title" | Sends an edit to the editor for you to apply |
| "Transcribe my video" | The editor listens on your device, or WhisperX does, and times every word |
| "Set up a project folder" | Makes the five stages, or sorts files into them |
| "Find where I say growth" | Gives you each moment |
| "Make my B-roll" | HyperFrames animates it, pinned to the word you chose |
| "What have I changed on this project?" | Recaps your edits and Claude's |
| "Show the highlights of my project" | Lists the moments you starred |
| "Sync the editor code to GitHub" | Keeps this folder and your editor the same |

## In the editor

- Every edit is logged by itself. See it under **Projects > Edit history**.
- Press the star, or **M**, to highlight a moment. Name it under **Projects > Highlights**.
- It saves by itself. There is no Save button.
- **Media > Work from a folder** (installed app) uses a folder of yours, OneDrive included:

  ```
  My video/
    01_raw/        raw footage
    02_b-roll/     B-roll
    03_graphics/   pictures and graphics
    04_audio/      music, voice and effects
    05_main/       project.json (the timeline) and words/ (transcripts)
  ```

  Open the same folder on another computer and the video is rebuilt from it. A moved or missing file is named, not lost.
- **Words > Listen for words and sounds** finds what is said (English) and what the sounds are, on your device.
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

## Install as an app

Working from a folder needs the installed app: open the editor in the Claude desktop app and choose **Work from a folder**, or **Install as app** in its menu. It asks for full access once for each new version, because that is the only kind of file access Claude offers. The editor uses it for the folder you choose and for temporary files.

## Listening

| Part | Licence |
|---|---|
| [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx), the model exports | Apache 2.0 |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime), runs them | MIT |
| NVIDIA Parakeet TDT-CTC 110M, speech | CC BY 4.0 |
| [CED mini](https://github.com/RicherMans/CED), sounds | Apache 2.0 |

The model files are too big for this repo. `sh scripts/get-models.sh` rebuilds them.

## Privacy

Footage stays in your browser. File names, timeline settings, highlights, transcripts and the edit log are kept in your own private artifact, so Claude can read them. Nothing about your projects is written to this repo.

## Needs

A Claude plan with artifacts. A Firecrawl connection is optional, for pulling new pieces from the UI/UX Library.

Icons: Bootstrap Icons (MIT). Video encoding: Mediabunny (MPL-2.0), loaded from jsDelivr.
