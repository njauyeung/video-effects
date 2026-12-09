#!/usr/bin/env bash
# VHS Retro: soft image, colour bleed, scanlines, tape noise, a rolling tracking band and a PLAY overlay.
# Usage: ./ffmpeg.sh [input.mp4] [output.mp4]
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
IN="${1:-$DIR/../../samples/clip-a.mp4}"
OUT="${2:-$DIR/out.mp4}"

BLEED=6          # px, chroma (colour) offset
SOFTNESS=1.2     # blur sigma
NOISE=14         # 0-100
SCANLINE=0.72    # brightness of every 4th line (1 = off)
LABEL="PLAY ▶"

ffmpeg -y -i "$IN" -vf "\
gblur=sigma=$SOFTNESS,\
chromashift=cbh=$BLEED:crh=-$BLEED,\
eq=saturation=1.35:contrast=1.1:gamma=1.05,\
noise=alls=$NOISE:allf=t,\
geq=lum='lum(X,Y)*if(mod(Y,4),1,$SCANLINE)':cb='cb(X,Y)':cr='cr(X,Y)',\
drawbox=x=0:y='mod(t*160,ih+40)-40':w=iw:h=14:color=white@0.18:t=fill,\
drawtext=font=Monospace:text='$LABEL':fontsize=h/16:fontcolor=white:x=w*0.05:y=h*0.07:shadowx=3:shadowy=3,\
drawtext=font=Monospace:text='SP %{pts\\:hms}':fontsize=h/22:fontcolor=white:x=w*0.05:y=h*0.86:shadowx=2:shadowy=2,\
format=yuv420p" -c:v libx264 -crf 18 -c:a copy "$OUT"
