#!/usr/bin/env bash
# Cinematic Bars + Teal/Orange: 2.39:1 letterbox slides in over a teal-shadow / warm-highlight grade.
# Usage: ./ffmpeg.sh [input.mp4] [output.mp4]
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
IN="${1:-$DIR/../../samples/clip-a.mp4}"
OUT="${2:-$DIR/out.mp4}"

RATIO=2.39       # target aspect (2.39 scope, 2.0 univisium, 1.85 flat)
BAR_IN=0.6       # s for the bars to slide in (0 = static)
TEAL=0.14        # push shadows toward teal
ORANGE=0.12      # push highlights toward orange

BAR="(ih-iw/$RATIO)/2"
GROW="min(t/max($BAR_IN,0.001),1)"
ffmpeg -y -i "$IN" -vf "\
colorbalance=rs=-$TEAL:gs=0.02:bs=$TEAL:rh=$ORANGE:gh=0.03:bh=-$ORANGE,\
eq=contrast=1.08:saturation=1.12,\
drawbox=x=0:y=0:w=iw:h='$BAR*$GROW':color=black:t=fill,\
drawbox=x=0:y='ih-$BAR*$GROW':w=iw:h='$BAR*$GROW':color=black:t=fill,\
format=yuv420p" -c:v libx264 -crf 18 -c:a copy "$OUT"
