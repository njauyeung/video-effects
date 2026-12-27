---
name: make-broll
description: This skill should be used when the user wants animated B-roll or motion graphics for their video - "make my B-roll", "animate this stat", "make a clip for when I say pricing", "use HyperFrames".
---

# Make B-roll and pin it to a word

HyperFrames (HeyGen, Apache 2.0) turns an HTML page into an MP4. The finished clip is placed in the editor on the word it belongs to.

## Decide what to make

Read `live/state` as the `edit-video` skill describes. Highlights whose note starts with "B-roll:" are the user's requests: `word` is the word and `at` the timeline second. With none, pick from what the user asked for and the `speech` lines.

Show what the line says: a number growing, a name, a list building, two things compared. Use only facts that the user said or gave; never invent a figure for a chart. Keep each clip 2 to 4 seconds, no longer than its line. Match the project's `ratio` (9:16 is 1080 by 1920, 16:9 is 1920 by 1080) and its colours and fonts.

## Build and render

Needs Node 22.19 or newer, FFmpeg and Chrome. Turn off its usage reporting with `HYPERFRAMES_NO_TELEMETRY=1`.

1. Copy `${CLAUDE_PLUGIN_ROOT}/templates/broll` to a new folder in the working directory, one folder per clip. Run `npm install gsap` elsewhere and copy `node_modules/gsap/dist/gsap.min.js` into the folder.
2. Edit `index.html`. Keep `data-composition-id`, the matching name in `window.__timelines`, and a paused GSAP timeline. Set `data-duration`, `data-width` and `data-height`. Bundled fonts include Inter, Oswald, Playfair Display and Space Mono; any other needs its file and an `@font-face`. For richer pieces run `npx hyperframes docs`, or use HyperFrames' own skills if they are installed.
3. Run `npx hyperframes lint FOLDER` and fix errors.
4. Run `npx hyperframes render FOLDER -o FOLDER/out.mp4`.
5. Look at two or three stills from the result before using it.

Do not use `share`, `publish`, `cloud` or `auth`: they send the project to HeyGen.

## Send it to the editor

1. Upload the MP4 as an asset of the editor artifact (32 MB at most). Take the asset's id: the last part of its `/_blob/` address.
2. Add a new document to the `incoming` collection:

   ```json
   { "asset": "id", "name": "Pricing chart.mp4", "project_id": "from live/state", "at_word": { "phrase": "pricing", "nth": 1 }, "clip": { "fadeIn": 0.1 } }
   ```

   Use `start` (timeline seconds) in place of `at_word` when the words are not known. `lane` is optional. For a small overlay, set `"clip": { "fit": "fit", "zoom": 0.4, "x": 0.25, "y": -0.3 }`.
3. The open editor adds it to the media, places it and removes the document. If the document stays, the editor is closed or on another project; if it gains `failed`, the clip could not be read. Then send the MP4 to the user to import.

Without artifact tools, give the user the MP4 and the word it belongs to: in the editor they import it, put it on a layer, select the word in Words and press "Pin clip here".
