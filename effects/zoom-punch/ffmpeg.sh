#!/usr/bin/env bash
# Zoom Punch: snaps the frame in on a hit, then eases back out. Classic beat-sync edit.
# Usage: ./ffmpeg.sh [input.mp4] [output.mp4]
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
IN="${1:-$DIR/../../samples/clip-a.mp4}"
OUT="${2:-$DIR/out.mp4}"

AMOUNT=0.25   # extra zoom at the hit (0.25 = 125%)
DECAY=6       # how fast it eases back (higher = snappier)
HIT1=1.0      # s, first punch
HIT2=2.5      # s, second punch
W=1280; H=720; FPS=30

P="gte(it,$HIT1)*exp(-(it-$HIT1)*$DECAY)+gte(it,$HIT2)*exp(-(it-$HIT2)*$DECAY)"
# Upscale first so zoompan doesn't shimmer, then zoom around the centre.
ffmpeg -y -i "$IN" -vf "\
scale=$((W*2)):$((H*2)),\
zoompan=z='1+$AMOUNT*($P)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${H}:fps=$FPS,\
format=yuv420p" -c:v libx264 -crf 18 -c:a copy "$OUT"
