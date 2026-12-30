---
name: make-format
description: This skill should be used when the user wants a reusable video format - "save this format", "turn this reel into a format", "make a template from this project", "break down why this video works", "add this to my formats", or when they approve a reel found by another agent.
---

# Make a format

A format is the shape of a video without its content: the hook, the beats, the timing and the look. It lives in `Videos/assets/formats/<name>/`.

| File | Needed | Holds |
|---|---|---|
| `format.md` | Always | The card: status, length, shape, hook, beats, what to film, edit rules, why it works, what we learned |
| `mystyle.md`, `storyboard.md` | With a template | The approved look and the shot plan |
| `template.json`, `format.json`, `files/` | With a template | A timeline with empty places, a list of what fills them, and its own graphics and sounds |
| `preview.mp4` | With a template | A small finished example |

Status: **Idea** (seen or drafted), **Ready** (the user approved a finished video in it), **Proven** (beat their usual three times), **Retired**.

## From a reel

1. Save it with `get-reference.sh`, or ask for a screen recording, and measure it with `study.sh` (in this plugin's `scripts` folder, or `engine/` in the repo). Watch it with the sound off first.
2. `python3 content.py VIDEOS new-format "NAME"`, then fill in the card. Separate the mechanic (reuse it) from the words, footage, music and design (never copy them). Credit the source.
3. Say what you could not measure. Give why it works as a judgement, not a fact.
4. Show the user the hook, the beats and what they'd film. Use it on one real video before building a template.

## From a finished project

1. Copy `project.json`'s `doc` to `template.json`, keeping `ratio`, `off`, `show`, `marks` and `clips`. Set `a` to null on every clip whose file changes, and `ids` to [] in photo sets.
2. Copy the graphics and sounds that stay into `files/`. No personal footage.
3. Write `format.json`:
   - `slots`: `{ id, ask, folder, kind, min, best, into, default }`. `folder` is inside the project's `01_raw`. `many` fills photo sets, with `into: [{ clip, from }]`. `one` and `list` fill single clips, with `into` a list of clip-id lists.
   - `keep`: `{ file name: [clip ids] }`.
   - `texts`: `{ id, clips, default }` for every line that changes.
4. Test with different footage: `build` a scratch project, `render.py` it, and look at the stills. `python3 content.py VIDEOS check` must say All good.
5. Tell the user what still has to be redrawn by hand, such as a picture with a date in it.
