#!/bin/sh
# Gets the three tools that save videos from links: yt-dlp, Deno (YouTube needs it) and FFmpeg. Usage: sh get-links.sh "/folder/to/keep/them"
# Everything comes from its maker's own release or from PyPI and is checked against a known SHA-256 before it is used. Nothing else on the computer changes.
set -eu
B="$1"; mkdir -p "$B"; T="$(mktemp -d "$B/.new.XXXXXX")"; trap 'rm -rf "$T"' EXIT; cd "$T"
P=https://files.pythonhosted.org/packages; OS="$(uname -s)"; M="$(uname -m)"
case "$OS-$M" in
  Darwin-arm64) Y=yt-dlp_macos
    D="$P/e5/d7/ab82fc094f40477c2cbb641406dc32ecbff5edd6800c9674d62e725de975/deno-2.9.10-py3-none-macosx_11_0_arm64.whl"; DS=20287722931cebd2c08783ae781fb798d54a96b8d0d982e732e6aa609ae8a3fb
    F="$P/dc/4d/6dd3d55215c69761ffcdd5042ac761cc8b70f2777f363e0e7850336523d0/imageio_ffmpeg-0.8.2-py3-none-macosx_12_0_arm64.whl"; FS=113f7c0b6ea4bbc67005ddb0d8b63ed27a35b01c13c79ea9c459442f627aa4f3 ;;
  Darwin-x86_64) Y=yt-dlp_macos
    D="$P/68/19/3975b15498bddc6ebd33a3c600cb4ffbc3a686587c651669edaaeba733e3/deno-2.9.10-py3-none-macosx_10_12_x86_64.whl"; DS=8b3e3cb5d3fa7dd004b70c2762788a90f2084f8c5373b29fc076d505f8d05746
    F="$P/9a/ba/3fec33193ac1ac28eb1a096d753955fa1db6cb09affc9eb935f3f6abbb2f/imageio_ffmpeg-0.8.2-py3-none-macosx_10_13_x86_64.whl"; FS=f9cbd6416cf0238f0e94167d91b3326b22d4588eeae1fd788c2e7cac9fc0c7c5 ;;
  Linux-x86_64) Y=yt-dlp_linux
    D="$P/b9/60/b309b581879accc4eaabe136e21e2093d30e93b672de74be22f221a0164e/deno-2.9.10-py3-none-manylinux_2_27_x86_64.whl"; DS=566703b777f84e58031c46df743d02f98d76ddd25af11081b65ee103599a8dee
    F="$P/5d/14/3b70aad546d18016d41ab45f41046ea0ab857a9b353fdf12f3f07a7a6f15/imageio_ffmpeg-0.8.2-py3-none-manylinux_2_28_x86_64.whl"; FS=4749aa8d7c46c0c194373e97d0dba0b8cee66cd1c4fcea84a91ac37d46f79dc1 ;;
  *) echo "There is no ready-made copy for this computer. Install yt-dlp, deno and ffmpeg yourself." >&2; exit 3 ;;
esac
get() { curl -fsSL --retry 3 --connect-timeout 20 --proto '=https' --proto-redir '=https' -o "$2" "$1" || { echo "Couldn’t download $2. Check the internet connection." >&2; exit 4; }; }
sum() { if command -v shasum >/dev/null; then shasum -a 256 "$1"; else sha256sum "$1"; fi | cut -d' ' -f1; }
same() { [ -n "$2" ] && [ "$(sum "$1")" = "$2" ] || { echo "$1 didn’t match its checksum, so it was thrown away." >&2; exit 5; }; }
R=https://github.com/yt-dlp/yt-dlp/releases/latest/download
echo "step 1 of 3: yt-dlp"; get "$R/SHA2-256SUMS" sums; get "$R/$Y" yt-dlp; same yt-dlp "$(awk -v f="$Y" '$2==f{print $1}' sums)"
echo "step 2 of 3: Deno"; get "$D" deno.zip; same deno.zip "$DS"; unzip -qjo deno.zip '*.data/scripts/deno'
echo "step 3 of 3: FFmpeg"; get "$F" ff.zip; same ff.zip "$FS"; unzip -qjo ff.zip 'imageio_ffmpeg/binaries/ffmpeg-*'; mv ffmpeg-* ffmpeg
for f in yt-dlp deno ffmpeg; do chmod 755 "$f"; mv -f "$f" "$B/$f"; done
echo done
