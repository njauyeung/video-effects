# Video engine

The tools behind the video editor, and how a video moves from footage to export. Everything here is plain files and shell scripts, so any person or any AI model can run it.

## Tools

| Job | Tool | Repository | Licence |
|---|---|---|---|
| Motion graphics | HyperFrames, turns HTML into video | https://github.com/heygen-com/hyperframes | Apache 2.0 |
| Cuts, joins, sound, exports | FFmpeg | https://github.com/FFmpeg/FFmpeg | LGPL/GPL |
| Captions | Whisper, speech to text | https://github.com/openai/whisper | MIT |
| Captions timed to each word | WhisperX, runs Whisper's models | https://github.com/m-bain/whisperX | BSD-2-Clause |
| References | yt-dlp, saves a video from a link | https://github.com/yt-dlp/yt-dlp | Unlicense |

None of their code is copied here. `sh engine/setup.sh` installs them on your computer.

| Run | Does |
|---|---|
| `sh engine/new-project.sh "~/…/Videos" "Winter trip"` | Makes the project's four folders |
| `sh engine/get-reference.sh LINK PROJECT [0:10-0:25]` | Saves a video, or part of one, into `02_references` and notes its source |
| `FORMAT=audio sh engine/get-reference.sh LINK FOLDER` | Saves only the sound |
| `sh engine/study.sh reference.mp4` | Measures the cuts and pace, and makes a sheet with one still a shot |
| `sh plugins/video-editor/scripts/transcribe.sh video.mov` | Times every spoken word |
| `python3 plugins/video-editor/scripts/content.py VIDEOS status` | The board: what is where, and who it waits on. `--help` lists the rest |
| `python3 plugins/video-editor/scripts/content.py VIDEOS build PROJECT --format NAME` | Makes the timeline from a format and the footage |
| `python3 plugins/video-editor/scripts/render.py VIDEOS PROJECT [--final]` | Exports a project with no window open. Needs Google Chrome and `pip install playwright` |
| `sh engine/pack.sh` | Makes the plugin file |
| `python3 plugins/video-editor/scripts/cut.py` | Cuts the original files from a list of times |
| `npx hyperframes render` in a copy of `plugins/video-editor/templates/broll` | Renders a motion graphic |

## Run the editor on its own

```
node engine/editor.mjs "/path/to/Videos"
```

Needs [Node](https://nodejs.org) 20 or newer. It opens in your browser and works from your `Videos` folder: timeline, effects, colour, captions, links, exports and saving. Run `sh plugins/video-editor/scripts/get-models.sh` once for transcripts and background removal.

**Choose the model behind the chat.** Copy `engine/.env.example` to `engine/.env` and set its address, name and key. Any service with an OpenAI-style chat address works, and so does a free model on your own computer through [Ollama](https://ollama.com). It needs to support tool calls. The key stays in that file and is never sent to the page. With no model, everything but the chat and the Plan steps still works.

**What it is allowed to do.** It answers only this computer, and only the page it opened. It reads and writes only inside folders you chose, and runs only the commands listed in `editor.mjs`.

Not there yet when it runs on its own: dictation, live search for audio, and reading OneDrive without its desktop app.

## Save a video from a link

Paste it under **Media** in the editor and choose where it goes: this project's `01_raw`, its `02_references`, or `assets/videos` for every project. You can save only the sound, or only a part such as `0:30-1:15`. Vertical and wide videos are saved at up to 1080p.

The first time, the editor fetches yt-dlp, FFmpeg and Deno (YouTube needs it), checks each one, and keeps them in its own folder. It uses your own copies if you have all three. `sources.md` in the same folder notes where each file came from. Save only what you have the right to use.

## Folders

```
Videos/
  assets/                     shared by every project, and grows over time
    audio/ videos/ graphics/ fonts/
    transitions/<name>/       the same, for transitions; transitions.md lists them all
    effects/<name>/           <name>.json (settings) and <name>.mp4 (what it looks like)
    formats/<name>/           a video's shape to use again: format.md, and a template if it has one
    video-preferences.md      what the owner likes, one dated entry each
  content/                    plan.md, videos.json and board.md, scripts/
  projects/<name>/
    01_raw/                   footage, sound, pictures
    02_references/            what it should look like
    03_drafts/                mystyle.md, storyboard.md, project.json (the timeline), first cuts
    04_exports/               finished videos, numbered
```

## From an idea to results

```
idea → script → film → edit → review → ready → posted → measured
```

| Step | Who | Instructions |
|---|---|---|
| Find formats and ideas | A scouting agent, or the owner | `content-manager/references/handover.md` |
| Save a format | The engine | `make-format` |
| Choose what to make, plan filming | Together. **The owner picks** | `content-manager` |
| Script | The engine drafts. **The owner approves** | `write-script` |
| Film | The owner | the script's checklist |
| Edit and draft | The engine | `produce-video` |
| Final cut | **The owner approves** | |
| Post | The owner | |
| Numbers | The engine records and compares | `content-manager` |

The instructions are in `plugins/video-editor/skills/`. A video in a format marked Ready skips steps 2 to 5 below, because its style and storyboard are already approved.

## How a video is made from scratch

1. **Raw.** Footage goes in `01_raw`. The request says what the video is for, and which pauses or parts to cut.
2. **References.** Videos and screenshots with the right look go in `02_references`. Measure them with `study.sh`.
3. **Style guide.** Write `03_drafts/mystyle.md`: Fonts, Captions, Pacing, Transitions, Colour, Graphics, Sound, Effects. Give sizes, seconds and `#rrggbb` colours. Start from `video-preferences.md`, and say where a reference differs from it. **Stop for approval.**
4. **Grow the library.** An effect or graphic in a reference that isn't in `assets` yet is rebuilt as an original and saved there, with its source credited. Never copy a creator's footage, words or logo.
5. **Storyboard.** Write `03_drafts/storyboard.md`: a table with the columns Time, Clip, On screen, Text, Move or effect, Sound. Clip is `file name @ second`. List the pauses and takes to cut, and anything missing. **Stop for approval.**
6. **Edit.** Build the timeline: footage, overlays, cuts, captions, music and graphics. Drafts go in `03_drafts`, finished videos in `04_exports`.
7. **Learn.** When the owner states a lasting preference, add an entry to `video-preferences.md`: a heading `## YYYY-MM-DD-NN: name`, then **Rule**, **Applies to**, **Said on**, **Before**.
