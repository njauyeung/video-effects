#!/bin/sh
# Makes video-editor.plugin, with the parts of engine/ that the plugin needs to render on its own.
# Use: sh engine/pack.sh [where to save it]
set -e
cd "$(dirname "$0")/.."; OUT="${1:-/tmp/video-editor.plugin}"; T="$(mktemp -d)"
cp -R plugins/video-editor/. "$T/"; cp engine/editor.mjs engine/host.js engine/get-reference.sh engine/study.sh engine/new-project.sh "$T/scripts/"
rm -f "$OUT"; (cd "$T" && zip -qr "$OUT" . -x "*.DS_Store" "*__pycache__*"); rm -rf "$T"; echo "$OUT"
