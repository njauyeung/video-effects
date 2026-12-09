#!/usr/bin/env bash
# Film Grain + Vignette: soft contrast, moving luma grain and darkened corners for a filmic look.
# Usage: ./ffmpeg.sh [input.mp4] [output.mp4]
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
IN="${1:-$DIR/../../samples/clip-a.mp4}"
OUT="${2:-$DIR/out.mp4}"

GRAIN=16          # 0-100, grain strength (luma only, so no colour speckle)
VIGNETTE=PI/7     # angle: smaller = gentler corners (PI/9 subtle, PI/5 heavy)
CONTRAST=1.06
SATURATION=0.9

ffmpeg -y -i "$IN" -vf "\
eq=contrast=$CONTRAST:saturation=$SATURATION,\
curves=preset=medium_contrast,\
noise=c0s=$GRAIN:c0f=t+u,\
vignette=angle=$VIGNETTE,\
format=yuv420p" -c:v libx264 -crf 18 -c:a copy "$OUT"
