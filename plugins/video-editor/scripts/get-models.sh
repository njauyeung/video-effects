#!/bin/sh
# Gets the models the editor listens and cuts out subjects with, into app/. About 162 MB, from the projects' own releases.
# They are too large for this repo, so run this before putting the editor on a new artifact.
set -e
APP=$(cd "$(dirname "$0")/../app" && pwd); TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT; mkdir -p "$APP/models"
R=https://github.com/k2-fsa/sherpa-onnx/releases/download
curl -fL "$R/asr-models/sherpa-onnx-nemo-parakeet_tdt_ctc_110m-en-36000-int8.tar.bz2" | tar xj -C "$TMP"
curl -fL "$R/audio-tagging-models/sherpa-onnx-ced-mini-audio-tagging-2024-04-19.tar.bz2" | tar xj -C "$TMP"
curl -fL https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-1.31.1.tgz | tar xz -C "$TMP"
SPEECH=$(find "$TMP" -path '*parakeet*' -name model.int8.onnx); SOUNDS=$(find "$TMP" -path '*ced-mini*' -name model.int8.onnx)
i=0; while [ $i -lt 5 ]; do dd if="$SPEECH" of="$APP/models/speech-$i.bin" bs=1000000 skip=$((i * 27)) count=27 2>/dev/null; i=$((i + 1)); done
cp "$SOUNDS" "$APP/models/sounds-0.bin"
cp "$TMP/package/dist/ort-wasm-simd-threaded.wasm" "$APP/models/"
cp "$TMP/package/dist/ort.wasm.min.mjs" "$TMP/package/dist/ort-wasm-simd-threaded.mjs" "$APP/"
curl -fL https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx -o "$APP/models/subject.bin"
ls -l "$APP/models"
