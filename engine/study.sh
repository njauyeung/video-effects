#!/bin/sh
# Measures a reference: its length, where it cuts, and the average shot. Makes a contact sheet with one still a shot.
# Usage: sh study.sh video.mp4 [sensitivity 0.1 to 0.6, default 0.3]
set -e
[ -f "$1" ] || { echo "Usage: sh study.sh video.mp4 [sensitivity]"; exit 1; }
B="${1%.*}"; S="${2:-0.3}"; L=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$1")
C=$(ffmpeg -hide_banner -i "$1" -vf "select='gt(scene,$S)',showinfo" -f null - 2>&1 | sed -n 's/.*pts_time:\([0-9.]*\).*/\1/p' | tr '\n' ' ')
N=$(echo $C | wc -w | tr -d ' ')
ffmpeg -v error -y -i "$1" -vf "select='eq(n,0)+gt(scene,$S)',scale=320:-2,tile=5x$((N / 5 + 1))" -fps_mode vfr -frames:v 1 "$B.shots.jpg"
awk -v l="$L" -v n="$N" -v c="$C" 'BEGIN { printf "{ \"seconds\": %.2f, \"shots\": %d, \"average_shot\": %.2f, \"cuts\": [", l, n + 1, l / (n + 1); k = split(c, a, " "); for (i = 1; i <= k; i++) printf "%s%.2f", (i > 1 ? ", " : ""), a[i]; print "] }" }' | tee "$B.shots.json"
echo "Contact sheet: $B.shots.jpg"
