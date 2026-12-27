#!/bin/sh
# Times every spoken word in a video or audio file with WhisperX. Runs on this computer; nothing is uploaded.
# Usage: sh transcribe.sh video.mov [model] [language]     models: tiny, base, small (default), medium, large-v3
set -e
[ -f "$1" ] || { echo "Usage: sh transcribe.sh video.mov [model] [language]"; exit 1; }
command -v ffmpeg >/dev/null || { echo "FFmpeg is missing. On a Mac: brew install ffmpeg"; exit 1; }
if command -v uvx >/dev/null; then RUN="uvx --python 3.12 whisperx@3.8.6"; elif command -v whisperx >/dev/null; then RUN=whisperx; else echo "Install uv first. On a Mac: brew install uv"; exit 1; fi
OUT=$(dirname "$1")
$RUN "$1" --model "${2:-small}" ${3:+--language "$3"} --device cpu --compute_type int8 --output_format json --output_dir "$OUT"
NAME=$(basename "$1"); echo "Done: $OUT/${NAME%.*}.json"
