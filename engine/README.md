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
| `python3 plugins/video-editor/scripts/cut.py` | Cuts the original files from a list of times |
| `npx hyperframes render` in a copy of `plugins/video-editor/templates/broll` | Renders a motion graphic |

## Folders

```
Videos/
  assets/                     shared by every project, and grows over time
    audio/ graphics/ fonts/
    effects/<name>/           <name>.json (settings) and <name>.mp4 (what it looks like)
    video-preferences.md      what the owner likes, one dated entry each
  projects/<name>/
    01_raw/                   footage, sound, pictures
    02_references/            what it should look like
    03_drafts/                mystyle.md, storyboard.md, project.json (the timeline), first cuts
    04_exports/               finished videos, numbered
```

## How a video is made

1. **Raw.** Footage goes in `01_raw`. The request says what the video is for, and which pauses or parts to cut.
2. **References.** Videos and screenshots with the right look go in `02_references`. Measure them with `study.sh`.
3. **Style guide.** Write `03_drafts/mystyle.md`: Fonts, Captions, Pacing, Transitions, Colour, Graphics, Sound, Effects. Give sizes, seconds and `#rrggbb` colours. Start from `video-preferences.md`, and say where a reference differs from it. **Stop for approval.**
4. **Grow the library.** An effect or graphic in a reference that isn't in `assets` yet is rebuilt as an original and saved there, with its source credited. Never copy a creator's footage, words or logo.
5. **Storyboard.** Write `03_drafts/storyboard.md`: a table with the columns Time, Clip, On screen, Text, Move or effect, Sound. Clip is `file name @ second`. List the pauses and takes to cut, and anything missing. **Stop for approval.**
6. **Edit.** Build the timeline: footage, overlays, cuts, captions, music and graphics. Drafts go in `03_drafts`, finished videos in `04_exports`.
7. **Learn.** When the owner states a lasting preference, add an entry to `video-preferences.md`: a heading `## YYYY-MM-DD-NN: name`, then **Rule**, **Applies to**, **Said on**, **Before**.
