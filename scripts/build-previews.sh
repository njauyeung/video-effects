#!/usr/bin/env bash
# Renders every effect with its FFmpeg script and writes the small web previews the site uses:
#   effects/<slug>/preview.mp4  (640x360, H.264, muted, plays on iPhone/Android/desktop)
#   effects/<slug>/poster.jpg   (still frame shown before the video loads)
# Usage: ./scripts/build-previews.sh            # all effects
#        ./scripts/build-previews.sh zoom-punch # one effect
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT

web() { # in out
  ffmpeg -y -loglevel error -i "$1" -an -vf "scale=640:-2,fps=30" -c:v libx264 -preset veryfast -crf 22 \
    -pix_fmt yuv420p -movflags +faststart "$2"
}

mkdir -p "$ROOT/samples/web"
for s in clip-a clip-b; do web "$ROOT/samples/$s.mp4" "$ROOT/samples/web/$s.mp4"; done

for dir in "$ROOT"/effects/*/; do
  slug="$(basename "$dir")"
  [[ $# -gt 0 && "$slug" != "$1" ]] && continue
  if [[ "$slug" == "flash-transition" ]]; then
    bash "$dir/ffmpeg.sh" "$ROOT/samples/clip-a.mp4" "$ROOT/samples/clip-b.mp4" "$TMP/$slug.mp4" >/dev/null 2>&1
  else
    bash "$dir/ffmpeg.sh" "$ROOT/samples/clip-a.mp4" "$TMP/$slug.mp4" >/dev/null 2>&1
  fi
  web "$TMP/$slug.mp4" "$dir/preview.mp4"
  ffmpeg -y -loglevel error -ss 1.1 -i "$dir/preview.mp4" -frames:v 1 -q:v 4 "$dir/poster.jpg"
  echo "✓ $slug  $(du -h "$dir/preview.mp4" | cut -f1)"
done
