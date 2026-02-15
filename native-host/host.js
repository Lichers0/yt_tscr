#!/usr/bin/env node
'use strict';

const { spawn } = require('child_process');

let child = null;

// Read Native Messaging message (4-byte length prefix + JSON)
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

// Send Native Messaging message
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
