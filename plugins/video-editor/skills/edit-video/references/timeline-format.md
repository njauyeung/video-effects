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

An effect is {name, cat (Motion, In and out, Transition, Look, Colour, Text), on (clip, text, both), note, source, base: {prop: value}, ink: "#rrggbb", grade: {...}, keys: [...]}. A key is {p, at, pts: [[time, value, ease], ...]}, where ease says how that point is reached, or {p, wave: amount, freq: times per second}. `at` says what time means:

- "in": seconds from the start of the clip
- "out": seconds before its end, negative, 0 is the end
- "all": 0 to 1 across the clip
- "clip": exact seconds from the start

The short form {p, at, from, to, dur, ease} is accepted too. Several keys on one prop multiply or add, so an "in" key should end at the normal value unless it should hold, and an "out" key should start there.

Properties with [normal, min, max]: x (Position across) [0, -1.5, 1.5]; y (Position down) [0, -1.5, 1.5]; scale (Size) [1, 0, 4]; rot (Rotation) [0, -360, 360]; opacity (Opacity) [1, 0, 1]; blur (Blur) [0, 0, 60]; zoomblur (Zoom blur) [0, 0, 1]; bright (Brightness) [1, 0, 3]; contrast (Contrast) [1, 0, 3]; sat (Saturation) [1, 0, 3]; hue (Hue shift) [0, -180, 180]; sepia (Sepia) [0, 0, 1]; grade (Colour grade strength) [1, 0, 1]; flash (White flash) [0, 0, 1]; vignette (Dark edges) [0, 0, 1]; grain (Film grain) [0, 0, 1]; bars (Cinema bars) [0, 0, 0.3]; split (Colour split) [0, 0, 0.05]; slices (Glitch slices) [0, 0, 1]; chars (Text typed on) [1, 0, 1]; left (Hide from the left) [0, 0, 1]; right (Hide from the right) [0, 0, 1]; top (Hide from the top) [0, 0, 1]; bottom (Hide from the bottom) [0, 0, 1]; cut (Remove background) [0, 0, 1]; flat (Flat colour) [0, 0, 1]; tunnel (Infinite zoom) [0, 0, 1]; hole (Opening size) [0.34, 0.08, 0.9]; holex (Opening across) [0, -0.45, 0.45]; holey (Opening down) [0, -0.45, 0.45]; next (Next clip: show) [0, 0, 1]; nextcut (Next clip: cut out) [0, 0, 1]; nextgrow (Next clip: grow from cut-out) [0, 0, 1]; nextflat (Next clip: flat colour) [0, 0, 1]; nextscale (Next clip: size) [1, 0, 4]; nextx (Next clip: across) [0, -1.5, 1.5]; nexty (Next clip: down) [0, -1.5, 1.5]. x and y are fractions of the frame. Eases: linear, in, out, inout, hold, back, bounce; "hold" jumps.

Properties that start with next, and tunnel, show the following clip before the cut. They work on a main clip that has another after it, usually with "out". cut, nextcut and nextgrow find the subject by themselves.

On a clip, `fx` takes names, or full effects as {def, amt}. A user's own animation is an effect called "My keyframes" with "clip" times.

## Colour

`grade` on a clip or in an effect: {exp -2 to 2 (exposure), con -1 to 1 (contrast), hi -1 to 1 (highlights), mid -1 to 1 (midtones), sh -1 to 1 (shadows), fade 0 to 1 (faded blacks), temp -1 to 1 (warmth), tint -1 to 1 (green to pink), sat -1 to 1 (saturation), vib -1 to 1 (vibrance), lo, mc, hc as "#rrggbb" with loA, mA, hA 0 to 1 (colour pushed into shadows, midtones and highlights)}. 0 is neutral. `match` and `lut` are made in the editor; leave them as they are.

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
