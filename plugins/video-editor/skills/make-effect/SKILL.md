---
name: make-effect
description: This skill should be used when the user shares a video, reel or tutorial and wants its technique as a reusable effect, or wants a colour preset - "rebuild this transition", "make this effect", "save this look", "match this grade", "add this to my effects".
---

# Make an effect

An effect is a folder in `Videos/assets/effects` holding one JSON file and a short film of it. It holds settings and keyframes, never footage, so it works on any clip and several can sit on one clip. The app in this repo comes with none: do not add presets to the repo.

1. **Learn how it is made.** For a link, get the transcript and caption; tutorials usually say the steps. If the method is only visible, ask for a screen recording and look at its frames. `engine/get-reference.sh` saves a video from a link, and `engine/study.sh` measures its cuts.
2. **Rebuild the technique, not the video.** Use the properties in `../edit-video/references/timeline-format.md`. Do not copy the creator's footage, titles or logos. Credit them in `source` as `link (@name)`.
3. **Name the limits.** Say what the engine cannot do. Matching shots, such as standing in the same spot, happen while filming: put that in `note`.
4. **Write the file** as `assets/effects/<name>/<name>.json`, with `<name>` in lower case: `{ "app": "video-editor", "type": "effect", "id": "fx-<name>", "name", "cat", "on", "note", "source", "base", "keys", "grade", "ink" }`. Keep `id` when changing an effect.
5. **Check it.** Look at frames before, during and after the move. A transition must end on the next clip exactly as it starts. Then save a 2 to 3 second `<name>.mp4` beside it. The editor makes this film itself when an effect is saved there.
6. **A transition goes in `assets/transitions/<name>`** with `cat` "Transition", not in `effects`. Add or update its row in `assets/transitions/transitions.md` and set Status to Ready.

When the user only wants to remember a transition, or a reference uses one that is not saved, add a row with Status "To build": what happens, best for, link and creator, date. Keep every row already there.

Common builds:

| Look | Built from |
|---|---|
| Next person flickers over the shot | `nextcut` 1, `next` and `nextflat` switching with `hold`, `ink` |
| Endless zoom into the next clip | `tunnel` 0 to 1, `hole`, `holex`, `holey`, `zoomblur` |
| Next scene grows out of its subject | `next` 0 to 1, then `nextgrow` 0 to 1 |
| Glitch on a matched cut | `slices`, `split`, `next` with `hold` |
| Text revealed while walking past | `right` 1 to 0 on the text, and the footage again above it with `cut` 1 |
