// Generates a self-contained install script for the Native Messaging host

const HOST_NAME = 'com.yt_tscr.ai_host';
const HOST_DIR = '.yt-tscr-ai-host';

// host.js source code embedded as a string
const HOST_JS_SOURCE = `#!/usr/bin/env node
'use strict';

const { spawn } = require('child_process');

let child = null;

function readMessage(callback) {
  let buf = Buffer.alloc(0);
  process.stdin.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 4) {
      const len = buf.readUInt32LE(0);
      if (buf.length < 4 + len) break;
      const msg = JSON.parse(buf.slice(4, 4 + len).toString('utf8'));
      buf = buf.slice(4 + len);
      callback(msg);
    }
  });
}

function sendMessage(obj) {
  const json = JSON.stringify(obj);
  const header = Buffer.alloc(4);
  header.writeUInt32LE(json.length, 0);
  process.stdout.write(header);
  process.stdout.write(json);
}

readMessage((msg) => {
  if (msg.action === 'ping') {
    sendMessage({ type: 'pong' });
    return;
  }

  if (msg.action === 'cancel') {
    if (child) {
      child.kill();
      child = null;
    }
    return;
  }

  if (msg.action === 'prompt') {
    if (child) {
      child.kill();
      child = null;
    }

    child = spawn('claude', ['-p', msg.text], {
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: true,
    });

    child.stdout.on('data', (data) => {
      sendMessage({ type: 'chunk', data: data.toString('utf8') });
    });

    child.stderr.on('data', (data) => {
      sendMessage({ type: 'error', message: data.toString('utf8') });
    });

    child.on('close', (code) => {
      sendMessage({ type: 'done', code });
      child = null;
    });

    child.on('error', (err) => {
      sendMessage({ type: 'error', message: err.message });
      child = null;
    });
  }
});
`;

function generateInstallScript(extensionId: string): string {
  return `#!/bin/bash
set -e

HOST_NAME="${HOST_NAME}"
HOST_DIR="$HOME/${HOST_DIR}"
HOST_JS="$HOST_DIR/host.js"
EXT_ID="${extensionId}"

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

# Check Node.js
if ! command -v node &> /dev/null; then
  echo "Error: Node.js is not installed. Please install it first."
  exit 1
fi

# Create host directory
mkdir -p "$HOST_DIR"
mkdir -p "$TARGET_DIR"

# Write host.js
cat > "$HOST_JS" << 'HOSTEOF'
${HOST_JS_SOURCE}HOSTEOF

chmod +x "$HOST_JS"

# Write NM manifest
cat > "$TARGET_DIR/$HOST_NAME.json" << MANIFESTEOF
{
  "name": "$HOST_NAME",
  "description": "YouTube Transcriber AI Host",
  "path": "$HOST_JS",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://$EXT_ID/"]
}
MANIFESTEOF

echo ""
echo "Successfully installed native messaging host!"
echo "  Host:     $HOST_JS"
echo "  Manifest: $TARGET_DIR/$HOST_NAME.json"
echo "  Extension: $EXT_ID"
echo ""
echo "You can now close this terminal and click 'Check Connection' in the extension."
`;
}

export function downloadInstallScript(): void {
  const extensionId = chrome.runtime.id;
  const script = generateInstallScript(extensionId);
  const blob = new Blob([script], { type: 'application/x-sh' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = 'setup-yt-ai-host.sh';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
