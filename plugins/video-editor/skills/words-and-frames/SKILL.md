---
name: words-and-frames
description: This skill should be used when the user wants to work with what is said in a video - "transcribe my video", "find where I say growth", "cut the ums and bad takes", "add captions", "put a title on that word", "pin this clip to a word", "make a clean cut with FFmpeg".
---

# Connect words to frames

WhisperX times every spoken word. The editor uses those times to find, cut, caption and pin. A pinned title, clip or highlight stays with its word when later cuts move it.

Find the editor and read `live/state` as the `edit-video` skill describes. In the state, `sounds_heard` names sounds as [name, start, end, confidence] and `speech` holds what is said in each media file, as lines that start with their second in the source file. If it is there, skip to "Edit by word".

## Transcribe

The quickest way is inside the editor: Words, then "Listen for words and sounds" (English, on the device, 157 MB the first time). Use WhisperX below for other languages or when that transcript is not good enough.

1. Get the footage. It never leaves the user's browser, so ask for the file, or use it from their computer when this session can reach it. File names must match the ones in `media`.
2. Run `sh ${CLAUDE_PLUGIN_ROOT}/scripts/transcribe.sh video.mov`. It needs FFmpeg and uv. Add a model name for hard audio (`medium`, `large-v3`) and a language code if it is known. The first run downloads the tools and speech models (a few GB) and is slow; later runs are not.
3. If the models cannot be downloaded (huggingface.co, download.pytorch.org or raw.githubusercontent.com refused), do not look for another route. Give the user the choice: run the script on their own computer, or allow those sites for this session in their Claude settings.
4. Run `python3 ${CLAUDE_PLUGIN_ROOT}/scripts/words.py pack talk.json video.mov words.json` and store that file as a new document in the editor's `words` collection. The open editor picks it up by file name. Without artifact tools, tell the user to drop the `.json` file onto the editor.
5. Check `speech` in `live/state` before saying that the words arrived.

A transcript can mishear names and numbers, and WhisperX gives no exact time for some numbers. Check a quote against the user before putting it on screen.

## Edit by word

- Find: `python3 ${CLAUDE_PLUGIN_ROOT}/scripts/words.py find talk.json "growth"`, or read `speech`.
- Turn a source second into a timeline second: find the main clip with the same `a` where `in <= t < out`; the answer is `start + (t - in) / speed`.
- Suggest edits through `live/edit`, as the `edit-video` skill describes:
  - **Pin** a layer or audio clip: give it `"link": { "a": media id, "t": source second of the word, "w": the word, "d": 0 }` and the matching `start`. Keep any `link` that a clip already has.
  - **Captions:** one text clip with `"cap": { "n": words at a time, "hi": "#ffd60a" }`. It covers the whole video and follows every cut. Never write captions as separate clips.
  - **Cut:** split the main clip around the words, with about 0.08 s of air beside the ones that stay.
- For ums, long pauses and repeated takes, point the user to Words, then Tidy speech, in the editor. It shows what would go before cutting. For quick requests, the chat in the editor's corner can do all of this directly.

Never cut a line because it seems weak. Suggest it and let the user choose.

## Cut the original files with FFmpeg

The editor exports finished videos itself. Use this when the user wants a clean cut of the original files, for example to finish in another app.

Save the `live/state` document as `state.json`, then run `python3 ${CLAUDE_PLUGIN_ROOT}/scripts/cut.py state.json FOLDER out.mp4`. It keeps the cuts, speeds, volumes and framing of the main track, and leaves out titles, layers, effects and music; say so. HDR phone footage can look flat, so check a still first. It never overwrites a file.
