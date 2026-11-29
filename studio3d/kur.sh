#!/bin/bash
# 3D stüdyo kurulumu (her oturumda ~1 dk). Repo kökünden: bash studio3d/kur.sh
# Sonra: cd ~/studio3d/claude-animated-shorts/studio && source ~/studio3d/env.sh
set -e
REPO=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p ~/studio3d && cd ~/studio3d
[ -d claude-animated-shorts ] || git clone -q --depth 1 https://github.com/EssouliAnas/claude-animated-shorts
S=~/studio3d/claude-animated-shorts/studio
cd $S && [ -d node_modules ] || npm install --no-audit --no-fund >/dev/null
mkdir -p $S/src/videos/kumarbaz $S/src/videos/elif $S/src/videos/merak $S/public/kenney $S/public/merak
cp $REPO/studio3d/kumarbaz-3d/src/* $S/src/videos/kumarbaz/
cp $REPO/studio3d/elif-3d/src/* $S/src/videos/elif/
cp $REPO/studio3d/merak-3d/src/* $S/src/videos/merak/
cp -r $REPO/studio3d/kenney/* $S/public/kenney/
cp $REPO/studio3d/kumarbaz-3d/scripts/* $S/scripts/
cp $REPO/studio3d/Root.tsx $S/src/Root.tsx
CH=$(ls -d /opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell 2>/dev/null | head -1)
[ -n "$CH" ] || CH=$(which chromium google-chrome 2>/dev/null | head -1)
printf 'export CHROME=%s\nexport REMOTION_TMP=/tmp/rtmp\n' "$CH" > ~/studio3d/env.sh
echo "3D stüdyo hazır: $S (CHROME=$CH)"
