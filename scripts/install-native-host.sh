#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
HOST_JS="$PROJECT_DIR/native-host/host.js"
MANIFEST_SRC="$PROJECT_DIR/native-host/com.yt_tscr.ai_host.json"
HOST_NAME="com.yt_tscr.ai_host"

# Detect OS and set target directory
case "$(uname -s)" in
  Darwin)
    TARGET_DIR="$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts"
    ;;
  Linux)
    TARGET_DIR="$HOME/.config/google-chrome/NativeMessagingHosts"
    ;;
  *)
    echo "Unsupported OS: $(uname -s)"
    exit 1
    ;;
esac

mkdir -p "$TARGET_DIR"

# Make host executable
chmod +x "$HOST_JS"

# Get extension ID from argument or prompt
EXT_ID="${1:-}"
if [ -z "$EXT_ID" ]; then
  echo -n "Enter Chrome extension ID: "
  read EXT_ID
fi

# Generate manifest with correct paths
sed -e "s|HOST_PATH_PLACEHOLDER|$HOST_JS|" \
    -e "s|EXTENSION_ID_PLACEHOLDER|$EXT_ID|" \
    "$MANIFEST_SRC" > "$TARGET_DIR/$HOST_NAME.json"

echo "Installed native messaging host:"
echo "  Manifest: $TARGET_DIR/$HOST_NAME.json"
echo "  Host:     $HOST_JS"
echo "  Extension: $EXT_ID"
