# Video editor

A content engine and video editor that runs inside Claude, or [on its own with any model](../../engine/README.md#run-the-editor-on-its-own), with a history of every edit and the highlights of each project.

## What you can ask

| Say | What happens |
|---|---|
| "What should I film this week?" | Offers ideas from your plan, stories and saved formats, then one filming list |
| "Turn this reel into a format" | Breaks it down into a card you can film from, and later a template |
| "Write the script" | Drafts it to the format, in your voice, and waits for your yes |
| "I filmed it, edit it" | Builds the video from the format, checks it and sends a draft |
| "Log how that video did" | Records the numbers and compares formats |
| "Open my video editor" | Opens it, or sets it up the first time |
| "Cut the pauses and add a title" | Sends an edit to the editor for you to apply |
| "Transcribe my video" | The editor listens on your device, or WhisperX does, and times every word |
| "Start a new project called Winter trip" | Makes its folder with the four stages |
| "Rebuild this transition" with a link | Makes it an effect you can use on any clip |
| "Find where I say growth" | Gives you each moment |
| "Make my B-roll" | HyperFrames animates it, pinned to the word you chose |
| "What have I changed on this project?" | Recaps your edits and Claude's |
| "Show the highlights of my project" | Lists the moments you starred |
| "Sync the editor code to GitHub" | Keeps this folder and your editor the same |

## In the editor

- Every edit is logged by itself. See it under **Projects > Edit history**.
- Press the star, or **M**, to highlight a moment. Name it under **Projects > Highlights**.
- It saves by itself. There is no Save button.
- **Projects > New project** makes a folder beside your others:

  ```
  Videos/
    assets/
      audio/ videos/ graphics/ fonts/   shared by every project
      effects/<name>/             an effect's settings and a short film of it
      video-preferences.md        what you like, noted over time
    projects/Winter trip/
      01_raw/          footage, sound and pictures
      02_references/   what it should look like
      03_drafts/       style guide, storyboard, timeline and first cuts
      04_exports/      finished videos, numbered
  ```

  Installed as an app, the editor reads and saves these folders itself. Open in a browser, it makes the folders, saves the timeline and loads effects through your Microsoft 365 connection, while footage stays in the browser. Earlier projects still open.
- **Media > Paste a YouTube link** saves the video into this project, its references, or the shared assets: whole, in part, or sound only. It needs the installed app. A link pasted on a phone or in a browser waits until the app opens on your computer.
- **Plan** studies your references, writes a style guide for you to approve, then a storyboard with a picture for each shot, and only then builds the edit. Both are plain markdown files in `03_drafts`.
- **Effects** come from `assets/effects`. This repo has none, so the app starts empty. Each is a small JSON file of settings and keyframes that works on any clip, and you can stack several.
- **Settings > Effects** opens an effect's keyframes. Move, retime or change each one, or drag the clip along its path in the preview. **Save as a preset** writes it to your folder.
- **Settings > Swap for another file** replaces a picture or video and keeps the slot's shape, position, timing and effects. Good for turning a finished edit into a template.
- **Colour grade** has light, colour and tone controls, loads `.cube` LUTs, and can match a clip to a picture.
- **Put behind the person** places text behind whoever is in the shot.
- **Words > Have Claude look at it** (or your own model) describes what is in a clip, so the chat can edit by the picture. It sends stills to Claude, on your plan.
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

## On-device models

| Part | Licence |
|---|---|
| [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx), the model exports | Apache 2.0 |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime), runs them | MIT |
| NVIDIA Parakeet TDT-CTC 110M, speech | CC BY 4.0 |
| [U-2-Net](https://github.com/xuebinqin/U-2-Net) small, from [rembg](https://github.com/danielgatis/rembg), cuts out the subject | Apache 2.0, MIT |
| [CED mini](https://github.com/RicherMans/CED), sounds | Apache 2.0 |

The model files are too big for this repo. `sh scripts/get-models.sh` rebuilds them.

## Privacy

Footage stays on your device. Stills go to Claude only when you attach them or have it look at a clip. File names, timeline settings, highlights, transcripts and the edit log are kept in your own private artifact, so Claude can read them. Nothing about your projects is written to this repo.

## Needs

A Claude plan with artifacts. Optional: Microsoft 365, for OneDrive without installing the app, and Firecrawl, for the UI/UX Library and for finding audio.

Icons: Bootstrap Icons (MIT). Video encoding: Mediabunny (MPL-2.0), loaded from jsDelivr.
