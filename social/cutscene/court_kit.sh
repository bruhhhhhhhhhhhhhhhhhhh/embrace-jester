#!/usr/bin/env bash
# The COURT world's free assets (all Quaternius, CC0): base characters, two animation libraries, the downtown city kit,
# the car pack. About 400 MB. Also puts Pillow inside Blender's own Python (the character builder paints mouth sprites).
set -euo pipefail
K=${LP_KIT:-/tmp/q}; BL=${BLENDER_DIR:-/tmp/bl}
H=$(cd "$(dirname "$0")" && pwd)   # before the cd below: $0 is relative
mkdir -p "$K"; cd "$K"
get() { [ -d "$K/$4" ] || { python3 "$H/tools/itch_fetch.py" quaternius "$1" "$2" "$3" && unzip -oq "$3" ${5:+-d "$5"} && rm -f "$3"; }; }
get universal-base-characters "[Standard]" ubc.zip "Universal Base Characters[Standard]"
get universal-animation-library "[Standard]" ual.zip "Universal Animation Library[Standard]"
get universal-animation-library-2 "[Standard]" ual2.zip "Universal Animation Library 2[Standard]"
get downtown-city-megakit "[Standard]" dcity.zip "Exports"
get lowpoly-cars "Car Pack" cars.zip "cars" cars
[ -n "${NO_BLENDER_PIP:-}" ] && { echo "court kit ready in $K (no Blender here)"; exit 0; }
PY=$(ls "$BL"/blender-5.3.1-linux-x64/5.3/python/bin/python3* | head -1)
"$PY" -c "import PIL" 2>/dev/null || "$PY" -m pip install -q pillow
echo "court kit ready in $K"
