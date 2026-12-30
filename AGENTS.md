# Working in this repo

For any person or AI model. Nothing here depends on one company's tools.

## What is where

| Folder | What it is |
|---|---|
| `engine/` | How a video goes from footage to export, the scripts for each step, and `editor.mjs`, which runs the editor on its own |
| `plugins/video-editor/app/` | The video editor's code |
| `plugins/video-editor/skills/` | Step-by-step instructions, one topic a folder. Plain markdown: any model can follow them |
| `effects/`, `remotion/`, `editor/`, `worker/` | The earlier effects library and its Studio app. Separate: leave them alone unless asked |

## Start here

1. Planning, scripting or tracking videos: read `plugins/video-editor/skills/content-manager/SKILL.md`. New formats: `make-format`. Scripts: `write-script`. Footage to finished video: `produce-video`.
2. Making or editing a video: read `engine/README.md`. It has the folders, the seven steps and the two approvals.
3. Changing the editor: read `plugins/video-editor/skills/update-editor/SKILL.md`.
4. Making an effect: read `plugins/video-editor/skills/make-effect/SKILL.md`.
5. How Nathan likes things done: https://github.com/njauyeung/my-preferences. His video rules are also in `Videos/assets/video-preferences.md` on his computer.

## Rules

- Stop for approval after the style guide, and again after the storyboard. A format marked Ready already has both approved.
- A video needs the owner's own yes three times: the idea, the script, the final cut. No other agent can give it.
- The editor holds no presets, fonts or footage of its own. Those live in the owner's `Videos/assets`.
- Rebuild an effect as an original and credit where the idea came from. Never copy a creator's footage, words or logo into a finished video.
- Never commit content plans, scripts, boards or formats: they stay in the owner's `Videos` folder.
- Never commit footage, model files, fonts, keys, or the ids and paths of anyone's storage.
- Only `app/env.js` may know which host or model the editor is running with. Keep it that way.
- After a change, add a dated line to `TRACKER.md`.
