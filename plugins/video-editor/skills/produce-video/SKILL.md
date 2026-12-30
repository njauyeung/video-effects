---
name: produce-video
description: This skill should be used when footage is in and a video should be made from it - "I filmed it, edit it", "make the video", "the clips are uploaded", "build this from the format", "render a draft", "finalize the video", "make this reel again with new footage".
---

# Produce a video

`content.py` and `render.py` are in this plugin's `scripts` folder.

1. **Look at the footage.** Check every file opens, how long it is, which way up, and what is in it. Compare it with the script's list and say at once what is missing.
2. **Project.** Four folders in `Videos/projects/<name>`, footage in `01_raw/<the format's folder names>`. Leave originals as they are; put trimmed copies beside them.
3. **Timeline.**
   - Format with a template: `python3 content.py VIDEOS build PROJECT --format NAME --text id="..."`. It stops when footage is short, and lists text that still has the example's words. A template marked Ready brings an approved style and storyboard, so go on to the draft. Marked Idea: get a yes on both files first.
   - Guide only: write `mystyle.md` and `storyboard.md` from the card, get the yes on each, then build with the `edit-video` skill. For someone talking, transcribe first and cut from the words.
4. **Draft.** `python3 render.py VIDEOS PROJECT --stills /tmp/look`. It needs Node, Google Chrome, FFmpeg and Playwright. With the editor open on the user's side, its own Export button does the same.
5. **Look at every still**, then fix and render again: cropped heads, text over faces or pale areas, hidden pictures, wrong names, black or frozen moments, sound above -1 dB. For talking, check the captions against the words.
6. Send the draft with one line on what you'd change. Move it to `review`. Name anything you guessed.
7. On their yes: `render.py VIDEOS PROJECT --final`, then `move ID ready --approved "their words"`, and hand over the file with its caption and cover text. They post it.
8. Note what this taught us in the format's card. If a lasting taste came up, add it to `assets/video-preferences.md`.

If the footage is only on the user's computer and it can't be reached, say so and list what to upload.
