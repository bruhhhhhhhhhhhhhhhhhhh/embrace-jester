#!/usr/bin/env bash
# One-time setup for the $0 cutscene maker in a fresh Linux cloud box (no GPU). About 1.5 GB of downloads.
# Everything here is free and CC0/open: Blender, MPFB2 + MakeHuman CC0 assets, Kokoro-82M voices, Rhubarb, Poly Haven HDRIs.
set -euo pipefail
A=${CUTSCENE_ASSETS:-/tmp/assets}; BL=${BLENDER_DIR:-/tmp/bl}
mkdir -p "$A/mhdata" "$A/hdri" "$A/fonts" "$A/prints" "$BL"
sudo -n true 2>/dev/null && SUDO=sudo || SUDO=
$SUDO apt-get update -q >/dev/null; $SUDO apt-get install -y -q ffmpeg fonts-liberation unzip xz-utils libegl1 libegl-mesa0 libgl1-mesa-dri mesa-vulkan-drivers libvulkan1 libxkbcommon0 libsm6 libxi6 libxxf86vm1 >/dev/null
pip install -q kokoro-onnx soundfile pillow numpy

# Blender 5.3.1 (EEVEE renders on the CPU through Mesa)
if [ ! -x "$BL/blender-5.3.1-linux-x64/blender" ]; then
  for i in 1 2 3 4; do
    curl -fsSL --retry 3 -o "$BL/b.tar.xz" https://download.blender.org/release/Blender5.3/blender-5.3.1-linux-x64.tar.xz && tar -xJf "$BL/b.tar.xz" -C "$BL" && break
    echo "blender download failed, retry $i"; sleep $((i * 10))
  done
  rm -f "$BL/b.tar.xz"
fi
B="$BL/blender-5.3.1-linux-x64/blender"

# MPFB2 (MakeHuman for Blender) and its CC0 asset packs, face units and visemes for lip-sync
curl -sL -o "$A/mpfb.zip" https://extensions.blender.org/download/sha256:c075b3e9b94b8e5556a5f03f4653602d02ea306de08126e8f55ed6dee28a2dad/add-on-mpfb-v2.0.18.zip
"$B" -b --factory-startup --command extension install-file -r user_default -e "$A/mpfb.zip" || true
for p in asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip functional/visemes02.zip functional/faceunits01.zip asset_packs/glasses01/glasses01_cc0.zip; do
  f="$A/$(basename "$p")"; [ -f "$f" ] || curl -sL -o "$f" "http://files.makehumancommunity.org/$p"; unzip -oq "$f" -d "$A/mhdata"
done
U=~/.config/blender/5.3/extensions/.user/user_default/mpfb; mkdir -p "$U"; rm -rf "$U/data"; ln -sfn "$A/mhdata" "$U/data"

# voices (Kokoro-82M, runs fast on CPU) and lip-sync (Rhubarb)
R=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
[ -f "$A/kokoro.onnx" ] || curl -sL -o "$A/kokoro.onnx" $R/kokoro-v1.0.onnx
[ -f "$A/voices.bin" ] || curl -sL -o "$A/voices.bin" $R/voices-v1.0.bin
[ -x "$A/Rhubarb-Lip-Sync-1.14.0-Linux/rhubarb" ] || { curl -sL -o "$A/rhubarb.zip" https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v1.14.0/Rhubarb-Lip-Sync-1.14.0-Linux.zip; unzip -oq "$A/rhubarb.zip" -d "$A"; }

# sets: Poly Haven HDRIs (CC0), 2k
for h in cobblestone_street_night modern_buildings_night gym_01 warm_bar unfinished_office fireplace wooden_lounge comfy_cafe lythwood_room hotel_room; do
  [ -f "$A/hdri/$h.hdr" ] || curl -sL -o "$A/hdri/$h.hdr" "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/${h}_2k.hdr"
done
curl -sL -o "$A/fonts/PermanentMarker-Regular.ttf" https://raw.githubusercontent.com/google/fonts/main/apache/permanentmarker/PermanentMarker-Regular.ttf
cp -n "$(dirname "$0")/prints/"*.png "$A/prints/" 2>/dev/null || true
echo "cutscene setup done: $B"
