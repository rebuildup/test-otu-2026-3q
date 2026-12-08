#!/usr/bin/env bash
# Re-render the AE-native asset on device-mac through ae-a8n.
#
# The asset is produced by driving a REAL After Effects: ae-a8n launches AE,
# creates the comp, adds the text layers, applies the Gaussian Blur effect and
# renders every frame. The blur amount is written per frame, so the motion is
# rendered by After Effects itself rather than by this repository.
#
# Prerequisites on the render host (device-mac):
#   - After Effects 2026 or 2027 installed
#   - the @ido-bata/ae-a8n package available to node
#   - AE must not be blocked by a modal dialog (script-folder approval,
#     crash recovery, etc.). ae-a8n attaches to a running instance or
#     launches a fresh one; it never force-kills AE, because a hard kill
#     can leave a recovery modal that blocks the next session's scripting.
#
# Usage: bash production/ae/assets/aefield-soft-focus/render.sh [host]
set -euo pipefail

HOST="${1:-${AE_HOST:-device-mac}}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "${HERE}/../../../.." && pwd)"
REMOTE="${AE_REMOTE:-/Users/rebui/.npm/_npx/8facc6502206d727}"
REMOTE_FRAMES="${AE_REMOTE_FRAMES:-/Users/rebui/aenative-frames}"
LOCAL_TMP="${REPO}/.cache/aefield-soft-focus"

FPS=24

echo "rendering aefield-soft-focus on ${HOST} ..."

ssh "$HOST" "mkdir -p '$REMOTE' && cd '$REMOTE' && npm ls @ido-bata/ae-a8n >/dev/null 2>&1 || npx --yes @ido-bata/ae-a8n@0.7.0 doctor >/dev/null 2>&1 || true"
scp -q "${HERE}/build.mjs" "${HOST}:${REMOTE}/aenative-repo.mjs"
ssh "$HOST" "rm -rf '$REMOTE_FRAMES' && mkdir -p '$REMOTE_FRAMES' && cd '$REMOTE' && node aenative-repo.mjs"
ssh "$HOST" "ls -1 '$REMOTE_FRAMES' | wc -l"

rm -rf "$LOCAL_TMP"
mkdir -p "$LOCAL_TMP"
scp -q "${HOST}:${REMOTE_FRAMES}/*.png" "$LOCAL_TMP/"

FRAMES_DIR="${REPO}/deliverables/aefield-soft-focus/frames"
PREVIEW_DIR="${REPO}/assets/previews/aefield-soft-focus"
mkdir -p "$FRAMES_DIR" "$PREVIEW_DIR"
rm -f "$FRAMES_DIR"/*.png
cp "$LOCAL_TMP"/*.png "$FRAMES_DIR/"

# still: frame 12 of the 24-frame loop; video: the whole sequence at 24fps.
cp "$FRAMES_DIR/af_.00012.png" "${PREVIEW_DIR}/still.png"
ffmpeg -y -framerate "$FPS" -i "${FRAMES_DIR}/af_.%05d.png" \
  -vf "scale=960:540" -c:v libx264 -crf 22 -preset slow \
  -pix_fmt yuv420p -movflags +faststart "${PREVIEW_DIR}/motion.mp4"

ssh "$HOST" "cp /Users/rebui/aenative-build.log '${REMOTE}/aenative-build.log' >/dev/null 2>&1 || true"
scp -q "${HOST}:/Users/rebui/aenative-build.log" "${HERE}/evidence/build.log" 2>/dev/null || true

echo "frames: ${FRAMES_DIR}"
echo "previews: ${PREVIEW_DIR}"
