#!/usr/bin/env bash
set -euo pipefail

SERVER="${SERVER:-}"
REMOTE_DIR="${REMOTE_DIR:-/opt/seedance-video-remix}"
ZIP_FILE="${ZIP_FILE:-seedance-video-remix-tencent-cloud.zip}"

if [ -z "$SERVER" ]; then
  echo "Usage: SERVER=root@服务器IP bash deploy/upload-to-server.sh"
  exit 1
fi

if [ ! -f "$ZIP_FILE" ]; then
  echo "Missing $ZIP_FILE. Create it first from the project root."
  exit 1
fi

ssh "$SERVER" "mkdir -p '$REMOTE_DIR'"
scp "$ZIP_FILE" "$SERVER:/tmp/$ZIP_FILE"
ssh "$SERVER" "unzip -o '/tmp/$ZIP_FILE' -d '$REMOTE_DIR' && cd '$REMOTE_DIR' && sudo bash deploy/install-server.sh"

echo "Uploaded and installed."
echo "Open: http://${SERVER#*@}"
