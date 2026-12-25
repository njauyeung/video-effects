# Timeline and effect format

The editor ignores unknown fields and clamps numbers to their limits.

## Clips

Times are seconds. Lanes: "main" clips sit end to end in list order (their start is worked out for you); layers "o1" to "o5" are drawn over it, o5 in front; "a1" to "a5" are audio only. Clips in one layer or audio lane must not overlap.

**Every clip:** id, kind (media, text, shape), lane, start, in, out (the part of the source used; for text, shapes and pictures use in 0 and out = length), speed .25-4, vol 0-1, fadeIn, fadeOut, op (opacity 0-1), rot (degrees), x and y (offset from centre as a fraction of the frame, -.5 to .5; y positive is down), zoom, fx (list of {name, amt 0-2}), look {bright, contrast, sat, each 1 = normal}.

**Media:** a (media id), fit "fill" or "fit" (fit shows the whole picture; for picture in picture use fit "fit", zoom about .4 and x, y), round 0-1.

**Pinned clips:** link {a (media id), t (second in that file), w (the word said there), d (offset in seconds)} on a layer or audio clip keeps it on that moment when the main track is cut. Keep `link` and `at` as they are on clips you leave alone.

**Captions:** a text clip with cap {n (words at a time), hi (colour of the spoken word)} draws the spoken words by itself across the whole video.

**Text:** text, size (fraction of the short side: title .12-.16, caption .065-.08), font (Satoshi, Instrument Sans, Anton, Playfair Display, Space Mono, Caveat), style (shadow, outline, box, none), color and bg as #rrggbb. Text wraps at 88% of the frame width. Keep vertical video text between y -.36 and .32, clear of the app's own buttons.

**Shape:** shape (rect, circle, line, arrow, frame, progress, timer), color, w and h (fraction of the short side), round. A progress bar should last the whole video.

## Effects

An effect is {name, cat (Motion, In and out, Look, Text), on (clip, text, both), note, base: {prop: value}, keys: [...]}. A key is {p, at: "in" | "out" | "all", from, to, dur, ease} (in = first dur seconds, out = last dur seconds, all = whole clip) or {p, wave: amount, freq: times per second}. Several keys on one prop multiply or add, so an "in" key should end at the normal value unless it should hold, and an "out" key should start there.

Properties with [normal, min, max]: scale [1, 0, 4]; x [0, -1.5, 1.5]; y [0, -1.5, 1.5]; rot [0, -360, 360]; opacity [1, 0, 1]; blur [0, 0, 60]; bright [1, 0, 3]; contrast [1, 0, 3]; sat [1, 0, 3]; hue [0, -180, 180]; sepia [0, 0, 1]; flash [0, 0, 1]; vignette [0, 0, 1]; grain [0, 0, 1]; bars [0, 0, 0.3]; split [0, 0, 0.05]; chars [1, 0, 1]. x and y are fractions of the frame. eases: linear, in, out, inout, back, bounce. When given CSS, code or a description, recreate its motion as closely as these props allow and say what could not be matched.

## Highlights

`highlights` is a list of `{ at, note }`: a moment on the finished timeline in seconds, and why it matters. Highlights stay at their time when clips move, so check them after a cut.

## Example

```json
{ "id": "k3f9", "note": "Adds a title over the opening",
  "clips": [
    { "id": "6hrbwg2i" },
    { "kind": "text", "lane": "o1", "start": 0, "out": 3, "text": "Day one", "size": 0.14, "fx": ["Pop"] }
  ] }
```

A clip given by `id` alone stays exactly as it is.
