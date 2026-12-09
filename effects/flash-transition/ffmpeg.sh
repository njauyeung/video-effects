#!/usr/bin/env bash
# Flash Transition: clip A burns out to white and clip B fades up from it.
# Usage: ./ffmpeg.sh [clipA.mp4] [clipB.mp4] [output.mp4]
# Both clips must share resolution and frame rate.
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
A="${1:-$DIR/../../samples/clip-a.mp4}"
B="${2:-$DIR/../../samples/clip-b.mp4}"
OUT="${3:-$DIR/out.mp4}"

DURATION=0.5   # s, total length of the flash
OFFSET=1.75    # s into clip A where the flash starts
STYLE=fadewhite   # try: fadeblack, fadegrays, dissolve, smoothleft, circleopen, zoomin

ffmpeg -y -i "$A" -i "$B" -filter_complex "\
[0:v]settb=AVTB,fps=30[a];[1:v]settb=AVTB,fps=30[b];\
[a][b]xfade=transition=$STYLE:duration=$DURATION:offset=$OFFSET,format=yuv420p[v]" \
-map "[v]" -c:v libx264 -crf 18 "$OUT"
