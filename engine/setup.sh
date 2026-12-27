#!/bin/sh
# Installs the tools the video engine uses, then checks each one. Safe to run again.
set -u
if [ "$(uname)" = Darwin ]; then
  command -v brew >/dev/null || { echo "Install Homebrew first: https://brew.sh"; exit 1; }
  for p in ffmpeg yt-dlp deno uv node; do brew list "$p" >/dev/null 2>&1 || brew install "$p"; done
else
  command -v uv >/dev/null || pip install --user uv
  command -v yt-dlp >/dev/null || pip install --user yt-dlp
  command -v ffmpeg >/dev/null || echo "Install FFmpeg with your package manager, such as: sudo apt install ffmpeg"
fi
bad=0; check() { if command -v "$1" >/dev/null; then echo "ok       $2"; else echo "missing  $2"; bad=1; fi; }
check ffmpeg "FFmpeg, cuts"; check yt-dlp "yt-dlp, references"; check deno "Deno, which yt-dlp needs for YouTube"; check uv "uv, runs WhisperX for captions"; check npx "Node, runs HyperFrames for motion graphics"
[ $bad = 0 ] && echo "Ready. WhisperX and HyperFrames download themselves the first time they are used."; exit $bad
