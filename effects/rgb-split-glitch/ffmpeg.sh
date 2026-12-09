#!/usr/bin/env bash
# RGB Split Glitch: a constant subtle colour fringe, plus short hard glitch bursts on a beat.
# Usage: ./ffmpeg.sh [input.mp4] [output.mp4]
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
IN="${1:-$DIR/../../samples/clip-a.mp4}"
OUT="${2:-$DIR/out.mp4}"

SHIFT=6          # px, always-on red/blue offset
BURST_SHIFT=28   # px, offset during a glitch burst
EVERY=1.0        # s, time between bursts (match to your beat)
BURST=0.12       # s, length of each burst
NOISE=30         # 0-100, static added during a burst

ON="lt(mod(t,$EVERY),$BURST)"
ffmpeg -y -i "$IN" -vf "\
rgbashift=rh=-$SHIFT:bh=$SHIFT,\
rgbashift=rh=-$BURST_SHIFT:rv=3:bh=$BURST_SHIFT:bv=-3:enable='$ON',\
noise=alls=$NOISE:allf=t:enable='$ON',\
format=yuv420p" -c:v libx264 -crf 18 -c:a copy "$OUT"
