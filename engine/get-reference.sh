#!/bin/sh
# Saves a video from a link to study it. Usage: sh get-reference.sh "https://..." "/path/to/project" [start-end, such as 0:10-0:25]
# It goes in 02_references with a note of where it came from. Pass a folder that has no 02_references to save straight into it,
# such as Videos/assets/audio with FORMAT=audio. Only save what you have the right to, and don't put someone else's clip in your own video.
set -e
[ -n "${2:-}" ] && [ -d "$2" ] || { echo 'Usage: sh get-reference.sh "https://..." "/path/to/project" [start-end]'; exit 1; }
command -v yt-dlp >/dev/null || { echo "yt-dlp is missing. Run engine/setup.sh"; exit 1; }
D="$2"; [ -d "$2/02_references" ] && D="$2/02_references"
if [ "${FORMAT:-video}" = audio ]; then set -- "$1" "$2" "${3:-}" -x --audio-format m4a; else set -- "$1" "$2" "${3:-}" -S "vcodec:h264,res:1080,ext:mp4" --merge-output-format mp4; fi
U="$1"; T="$3"; shift 3; [ -n "$T" ] && set -- "$@" --download-sections "*$T"
yt-dlp --no-playlist --windows-filenames --no-overwrites "$@" -P "$D" -o "%(title).60B [%(id)s].%(ext)s" \
  --print-to-file "after_move:- \`%(filename)s\`: %(title)s, by %(uploader|unknown)s. %(webpage_url)s" "$D/sources.md" "$U"
# Names only, so the editor can match each line to its file.
sed "s#\`$D/#\`#" "$D/sources.md" > "$D/.sources.tmp" && mv "$D/.sources.tmp" "$D/sources.md"
echo "Saved in $D"
