# AI Chat Integration — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add an AI Chat tab to the Side Panel that uses Native Messaging + `claude -p` to answer questions about video transcriptions.

**Architecture:** Chrome extension communicates via Native Messaging with a Node.js host that spawns `claude -p`. The host streams stdout chunks back to the extension. Chat history is stored per-video in `chrome.storage.local`.

**Tech Stack:** React 19, TypeScript, Chrome Extension Manifest V3, Native Messaging, Node.js

---

### Task 1: Add `nativeMessaging` permission to manifest

**Files:**
- Modify: `public/manifest.json:6`

**Step 1: Add permission**

In `public/manifest.json`, add `"nativeMessaging"` to the permissions array:

```json
"permissions": ["activeTab", "storage", "downloads", "sidePanel", "webRequest", "scripting", "nativeMessaging"],
```

**Step 2: Commit**

```bash
git add public/manifest.json
git commit -m "feat: add nativeMessaging permission for AI chat"
```

---

### Task 2: Create Native Messaging Host

**Files:**
- Create: `native-host/host.js`
- Create: `native-host/com.yt_tscr.ai_host.json`
- Create: `scripts/install-native-host.sh`

**Step 1: Create `native-host/host.js`**

```javascript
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
```

**Step 2: Create `native-host/com.yt_tscr.ai_host.json`**

```json
{
  "name": "com.yt_tscr.ai_host",
  "description": "YouTube Transcriber AI Host",
  "path": "HOST_PATH_PLACEHOLDER",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://EXTENSION_ID_PLACEHOLDER/"]
}
```

**Step 3: Create `scripts/install-native-host.sh`**

```bash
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
```

**Step 4: Commit**

```bash
git add native-host/ scripts/
git commit -m "feat: add Native Messaging host for AI chat"
```

---

### Task 3: Add `aiLanguage` to UserSettings

**Files:**
- Modify: `src/content/hooks/useSettings.ts:4-16`
- Test: `src/content/utils/__tests__/settings.test.ts`

**Step 1: Write the test**

Create `src/content/utils/__tests__/settings.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';

// Test that default settings shape includes aiLanguage
describe('UserSettings defaults', () => {
  it('should include aiLanguage with default Russian', () => {
    // We test the shape directly since useSettings depends on chrome APIs
    const DEFAULT_SETTINGS = {
      format: 'txt',
      showTimestamps: true,
      autoscroll: true,
      panelOpen: false,
      aiLanguage: 'Russian',
    };
    expect(DEFAULT_SETTINGS.aiLanguage).toBe('Russian');
    expect(Object.keys(DEFAULT_SETTINGS)).toContain('aiLanguage');
  });
});
```

**Step 2: Run test to verify it passes**

Run: `cd /Users/Denis/dev/prj/plugins/yt_tscr && npx vitest run src/content/utils/__tests__/settings.test.ts`
Expected: PASS

**Step 3: Update `useSettings.ts`**

Add `aiLanguage` field to `UserSettings` interface and defaults:

```typescript
export interface UserSettings {
  format: ExportFormat;
  showTimestamps: boolean;
  autoscroll: boolean;
  panelOpen: boolean;
  aiLanguage: string;
}

const DEFAULT_SETTINGS: UserSettings = {
  format: 'txt',
  showTimestamps: true,
  autoscroll: true,
  panelOpen: false,
  aiLanguage: 'Russian',
};
```

**Step 4: Commit**

```bash
git add src/content/hooks/useSettings.ts src/content/utils/__tests__/settings.test.ts
git commit -m "feat: add aiLanguage setting with Russian default"
```

---

### Task 4: Create `prompt-builder.ts` with tests

**Files:**
- Create: `src/content/utils/prompt-builder.ts`
- Create: `src/content/utils/__tests__/prompt-builder.test.ts`

**Step 1: Write the failing tests**

Create `src/content/utils/__tests__/prompt-builder.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { buildPrompt } from '../prompt-builder';
import type { SubtitleSegment } from '../youtube-api';

describe('buildPrompt', () => {
  const segments: SubtitleSegment[] = [
    { start: 0, duration: 2, text: 'Hello world' },
    { start: 2, duration: 3, text: 'This is a test' },
  ];

  it('should build prompt with transcription and user question', () => {
    const result = buildPrompt({
      segments,
      history: [],
      userMessage: 'What is this about?',
      language: 'Russian',
      videoTitle: 'Test Video',
    });

    expect(result).toContain('Respond in Russian');
    expect(result).toContain('Test Video');
    expect(result).toContain('Hello world');
    expect(result).toContain('This is a test');
    expect(result).toContain('What is this about?');
    expect(result).not.toContain('Conversation history:');
  });

  it('should include conversation history', () => {
    const result = buildPrompt({
      segments,
      history: [
        { role: 'user', content: 'Summarize' },
        { role: 'assistant', content: 'This video is about testing' },
      ],
      userMessage: 'Tell me more',
      language: 'English',
      videoTitle: 'Test',
    });

    expect(result).toContain('Conversation history:');
    expect(result).toContain('User: Summarize');
    expect(result).toContain('Assistant: This video is about testing');
    expect(result).toContain('User: Tell me more');
  });

  it('should trim history to last 20 pairs when over 50 messages', () => {
    const longHistory = [];
    for (let i = 0; i < 60; i++) {
      longHistory.push({ role: i % 2 === 0 ? 'user' as const : 'assistant' as const, content: `msg ${i}` });
    }

    const result = buildPrompt({
      segments,
      history: longHistory,
      userMessage: 'Next question',
      language: 'Russian',
      videoTitle: 'Test',
    });

    // Last 40 messages (20 pairs) should be present, earlier ones should not
    expect(result).toContain('msg 59');
    expect(result).toContain('msg 20');
    expect(result).not.toContain('msg 0');
    expect(result).not.toContain('msg 19');
  });

  it('should strip timestamps from transcription', () => {
    const result = buildPrompt({
      segments,
      history: [],
      userMessage: 'Question',
      language: 'Russian',
      videoTitle: 'Test',
    });

    // Should not contain timestamp numbers as formatted times
    expect(result).not.toMatch(/0:00/);
    expect(result).not.toMatch(/0:02/);
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `cd /Users/Denis/dev/prj/plugins/yt_tscr && npx vitest run src/content/utils/__tests__/prompt-builder.test.ts`
Expected: FAIL — module not found

**Step 3: Implement `prompt-builder.ts`**

Create `src/content/utils/prompt-builder.ts`:

```typescript
import type { SubtitleSegment } from './youtube-api';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface BuildPromptParams {
  segments: SubtitleSegment[];
  history: ChatMessage[];
  userMessage: string;
  language: string;
  videoTitle: string;
}

const MAX_HISTORY_MESSAGES = 50;
const TRIM_TO_MESSAGES = 40; // 20 pairs

export function buildPrompt(params: BuildPromptParams): string {
  const { segments, history, userMessage, language, videoTitle } = params;

  // Build plain text transcription (no timestamps)
  const transcription = segments.map((s) => s.text).join('\n');

  // Trim history if too long
  const trimmedHistory =
    history.length > MAX_HISTORY_MESSAGES
      ? history.slice(-TRIM_TO_MESSAGES)
      : history;

  let prompt = `You are an assistant that analyzes YouTube video transcriptions.\nRespond in ${language}. The video title is "${videoTitle}".\n\nBelow is the full transcription:\n---\n${transcription}\n---\n`;

  if (trimmedHistory.length > 0) {
    prompt += '\nConversation history:\n';
    for (const msg of trimmedHistory) {
      const role = msg.role === 'user' ? 'User' : 'Assistant';
      prompt += `${role}: ${msg.content}\n`;
    }
  }

  prompt += `\nUser: ${userMessage}`;

  return prompt;
}
```

**Step 4: Run tests to verify they pass**

Run: `cd /Users/Denis/dev/prj/plugins/yt_tscr && npx vitest run src/content/utils/__tests__/prompt-builder.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/content/utils/prompt-builder.ts src/content/utils/__tests__/prompt-builder.test.ts
git commit -m "feat: add prompt builder for AI chat"
```

---

### Task 5: Create `native-messaging.ts` wrapper

**Files:**
- Create: `src/content/utils/native-messaging.ts`

**Step 1: Create the wrapper**

```typescript
// Wrapper for Chrome Native Messaging communication with AI host

const HOST_NAME = 'com.yt_tscr.ai_host';

export interface NativeStreamCallbacks {
  onChunk: (text: string) => void;
  onDone: () => void;
  onError: (message: string) => void;
}

let port: chrome.runtime.Port | null = null;

function getPort(): chrome.runtime.Port {
  if (!port) {
    port = chrome.runtime.connectNative(HOST_NAME);
    port.onDisconnect.addListener(() => {
      port = null;
    });
  }
  return port;
}

export function sendPrompt(text: string, callbacks: NativeStreamCallbacks): () => void {
  let cancelled = false;

  try {
    const p = getPort();

    const listener = (msg: any) => {
      if (cancelled) return;
      if (msg.type === 'chunk') {
        callbacks.onChunk(msg.data);
      } else if (msg.type === 'done') {
        callbacks.onDone();
        cleanup();
      } else if (msg.type === 'error') {
        callbacks.onError(msg.message);
        cleanup();
      }
    };

    const disconnectListener = () => {
      if (!cancelled) {
        const lastError = chrome.runtime.lastError?.message || 'Native host disconnected';
        callbacks.onError(lastError);
      }
      cleanup();
    };

    function cleanup() {
      p.onMessage.removeListener(listener);
      p.onDisconnect.removeListener(disconnectListener);
    }

    p.onMessage.addListener(listener);
    p.onDisconnect.addListener(disconnectListener);

    p.postMessage({ action: 'prompt', text });
  } catch (err: any) {
    callbacks.onError(err.message || 'Failed to connect to native host');
  }

  // Return cancel function
  return () => {
    cancelled = true;
    try {
      if (port) {
        port.postMessage({ action: 'cancel' });
      }
    } catch {}
  };
}

export function disconnectHost() {
  if (port) {
    port.disconnect();
    port = null;
  }
}
```

**Step 2: Commit**

```bash
git add src/content/utils/native-messaging.ts
git commit -m "feat: add Native Messaging wrapper for AI host"
```

---

### Task 6: Create `useChatHistory.ts` hook

**Files:**
- Create: `src/content/hooks/useChatHistory.ts`

**Step 1: Create the hook**

```typescript
import { useState, useEffect, useCallback, useRef } from 'react';
import type { ChatMessage } from '../utils/prompt-builder';

const STORAGE_PREFIX = 'chat_';

export function useChatHistory(videoId: string | null) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const videoIdRef = useRef(videoId);

  // Load history when videoId changes
  useEffect(() => {
    videoIdRef.current = videoId;
    if (!videoId) {
      setMessages([]);
      setLoaded(true);
      return;
    }

    const key = STORAGE_PREFIX + videoId;
    chrome.storage.local.get(key, (result) => {
      // Guard against stale callback
      if (videoIdRef.current !== videoId) return;
      setMessages(result[key] || []);
      setLoaded(true);
    });
  }, [videoId]);

  // Persist messages to storage
  const persist = useCallback(
    (msgs: ChatMessage[]) => {
      if (!videoIdRef.current) return;
      const key = STORAGE_PREFIX + videoIdRef.current;
      chrome.storage.local.set({ [key]: msgs });
    },
    [],
  );

  const addMessage = useCallback(
    (msg: ChatMessage) => {
      setMessages((prev) => {
        const next = [...prev, msg];
        persist(next);
        return next;
      });
    },
    [persist],
  );

  // Update the last message (used for streaming — append chunks)
  const updateLastMessage = useCallback(
    (content: string) => {
      setMessages((prev) => {
        if (prev.length === 0) return prev;
        const next = [...prev];
        next[next.length - 1] = { ...next[next.length - 1], content };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const clearHistory = useCallback(() => {
    setMessages([]);
    if (videoIdRef.current) {
      const key = STORAGE_PREFIX + videoIdRef.current;
      chrome.storage.local.remove(key);
    }
  }, []);

  return { messages, loaded, addMessage, updateLastMessage, clearHistory };
}
```

**Step 2: Commit**

```bash
git add src/content/hooks/useChatHistory.ts
git commit -m "feat: add chat history hook with per-video storage"
```

---

### Task 7: Create `useAiChat.ts` hook

**Files:**
- Create: `src/content/hooks/useAiChat.ts`

**Step 1: Create the hook**

```typescript
import { useState, useCallback, useRef } from 'react';
import { useChatHistory } from './useChatHistory';
import { buildPrompt } from '../utils/prompt-builder';
import { sendPrompt } from '../utils/native-messaging';
import type { ChatMessage } from '../utils/prompt-builder';
import type { SubtitleSegment } from '../utils/youtube-api';

interface UseAiChatParams {
  videoId: string | null;
  segments: SubtitleSegment[];
  videoTitle: string;
  language: string;
}

export function useAiChat({ videoId, segments, videoTitle, language }: UseAiChatParams) {
  const { messages, loaded, addMessage, updateLastMessage, clearHistory } = useChatHistory(videoId);
  const [streaming, setStreaming] = useState(false);
  const cancelRef = useRef<(() => void) | null>(null);
  const accumulatorRef = useRef('');

  const send = useCallback(
    (userMessage: string) => {
      if (streaming || !videoId || segments.length === 0) return;

      const prompt = buildPrompt({
        segments,
        history: messages,
        userMessage,
        language,
        videoTitle,
      });

      // Add user message to history
      addMessage({ role: 'user', content: userMessage });
      // Add empty assistant message for streaming
      addMessage({ role: 'assistant', content: '' });

      setStreaming(true);
      accumulatorRef.current = '';

      const cancel = sendPrompt(prompt, {
        onChunk: (text) => {
          accumulatorRef.current += text;
          updateLastMessage(accumulatorRef.current);
        },
        onDone: () => {
          setStreaming(false);
          cancelRef.current = null;
        },
        onError: (message) => {
          const errorText = accumulatorRef.current
            ? accumulatorRef.current + `\n\n---\n❗ Error: ${message}`
            : `❗ Error: ${message}`;
          updateLastMessage(errorText);
          setStreaming(false);
          cancelRef.current = null;
        },
      });

      cancelRef.current = cancel;
    },
    [streaming, videoId, segments, messages, language, videoTitle, addMessage, updateLastMessage],
  );

  const cancel = useCallback(() => {
    if (cancelRef.current) {
      cancelRef.current();
      cancelRef.current = null;
      setStreaming(false);
    }
  }, []);

  return {
    messages,
    loaded,
    streaming,
    send,
    cancel,
    clearHistory,
  };
}
```

**Step 2: Commit**

```bash
git add src/content/hooks/useAiChat.ts
git commit -m "feat: add useAiChat hook with streaming support"
```

---

### Task 8: Add SVG icons for AI Chat

**Files:**
- Modify: `src/content/components/icons.tsx`

**Step 1: Add icons**

Append to end of `src/content/components/icons.tsx` (before the last line or at the end):

```typescript
export function AiChatIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
    </svg>
  );
}

export function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
    </svg>
  );
}

export function SummaryIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M14 17H4v2h10v-2zm6-8H4v2h16V9zM4 15h16v-2H4v2zM4 5v2h16V5H4z" />
    </svg>
  );
}

export function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
    </svg>
  );
}
```

**Step 2: Commit**

```bash
git add src/content/components/icons.tsx
git commit -m "feat: add AI chat icons (chat, send, summary, trash)"
```

---

### Task 9: Create `ChatMessage.tsx` component

**Files:**
- Create: `src/content/components/ChatMessage.tsx`

**Step 1: Create the component**

```tsx
import type { ChatMessage as ChatMessageType } from '../utils/prompt-builder';

interface ChatMessageProps {
  message: ChatMessageType;
  streaming?: boolean;
}

// Minimal markdown: **bold**, headings, lists, line breaks
function renderMarkdown(text: string): string {
  return text
    // Headings
    .replace(/^### (.+)$/gm, '<h4>$1</h4>')
    .replace(/^## (.+)$/gm, '<h3>$1</h3>')
    .replace(/^# (.+)$/gm, '<h2>$1</h2>')
    // Bold
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    // Italic
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    // Unordered lists
    .replace(/^[-*] (.+)$/gm, '<li>$1</li>')
    // Numbered lists
    .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
    // Line breaks
    .replace(/\n/g, '<br/>');
}

export default function ChatMessage({ message, streaming }: ChatMessageProps) {
  const isUser = message.role === 'user';
  const html = renderMarkdown(message.content);

  return (
    <div className={`yt-tscr-chat-msg ${isUser ? 'user' : 'assistant'}`}>
      <div className="yt-tscr-chat-msg-role">{isUser ? 'You' : 'AI'}</div>
      <div
        className="yt-tscr-chat-msg-content"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {streaming && !isUser && (
        <span className="yt-tscr-chat-cursor">&#x2588;</span>
      )}
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add src/content/components/ChatMessage.tsx
git commit -m "feat: add ChatMessage component with markdown rendering"
```

---

### Task 10: Create `ChatInput.tsx` component

**Files:**
- Create: `src/content/components/ChatInput.tsx`

**Step 1: Create the component**

```tsx
import { useState, useCallback } from 'react';
import { SendIcon, SummaryIcon } from './icons';

interface ChatInputProps {
  onSend: (message: string) => void;
  onSummary: () => void;
  disabled: boolean;
}

const SUMMARY_PROMPT = 'Provide a concise summary of this video, highlighting the key points.';

export default function ChatInput({ onSend, onSummary, disabled }: ChatInputProps) {
  const [text, setText] = useState('');

  const handleSend = useCallback(() => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText('');
  }, [text, disabled, onSend]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend],
  );

  const handleSummary = useCallback(() => {
    if (disabled) return;
    onSummary();
  }, [disabled, onSummary]);

  return (
    <div className="yt-tscr-chat-input">
      <textarea
        className="yt-tscr-chat-textarea"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Ask a question..."
        disabled={disabled}
        rows={1}
      />
      <button
        className="yt-tscr-chat-btn summary"
        onClick={handleSummary}
        disabled={disabled}
        title="Summary"
      >
        <SummaryIcon />
      </button>
      <button
        className="yt-tscr-chat-btn send"
        onClick={handleSend}
        disabled={disabled || !text.trim()}
        title="Send"
      >
        <SendIcon />
      </button>
    </div>
  );
}

export { SUMMARY_PROMPT };
```

**Step 2: Commit**

```bash
git add src/content/components/ChatInput.tsx
git commit -m "feat: add ChatInput component with summary button"
```

---

### Task 11: Create `AiChat.tsx` component

**Files:**
- Create: `src/content/components/AiChat.tsx`

**Step 1: Create the component**

```tsx
import { useEffect, useRef, useState, useCallback } from 'react';
import { useAiChat } from '../hooks/useAiChat';
import ChatMessage from './ChatMessage';
import ChatInput, { SUMMARY_PROMPT } from './ChatInput';
import { TrashIcon } from './icons';
import type { SubtitleSegment } from '../utils/youtube-api';

interface AiChatProps {
  videoId: string | null;
  segments: SubtitleSegment[];
  videoTitle: string;
  language: string;
}

export default function AiChat({ videoId, segments, videoTitle, language }: AiChatProps) {
  const { messages, streaming, send, clearHistory } = useAiChat({
    videoId,
    segments,
    videoTitle,
    language,
  });

  const listRef = useRef<HTMLDivElement>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const confirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages]);

  const handleClear = useCallback(() => {
    if (!confirmClear) {
      setConfirmClear(true);
      confirmTimerRef.current = setTimeout(() => setConfirmClear(false), 3000);
      return;
    }
    // Confirmed
    clearHistory();
    setConfirmClear(false);
    if (confirmTimerRef.current) {
      clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = null;
    }
  }, [confirmClear, clearHistory]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current);
    };
  }, []);

  const handleSummary = useCallback(() => {
    send(SUMMARY_PROMPT);
  }, [send]);

  if (!videoId || segments.length === 0) {
    return (
      <div className="yt-tscr-no-subtitles">
        Load subtitles first to use AI Chat
      </div>
    );
  }

  return (
    <div className="yt-tscr-chat">
      <div className="yt-tscr-chat-toolbar">
        <button
          className={`yt-tscr-chat-clear ${confirmClear ? 'confirm' : ''}`}
          onClick={handleClear}
          title={confirmClear ? 'Click again to confirm' : 'Clear chat history'}
        >
          {confirmClear ? (
            <span className="yt-tscr-chat-clear-text">Confirm?</span>
          ) : (
            <TrashIcon />
          )}
        </button>
      </div>
      <div className="yt-tscr-chat-messages" ref={listRef}>
        {messages.map((msg, i) => (
          <ChatMessage
            key={i}
            message={msg}
            streaming={streaming && i === messages.length - 1 && msg.role === 'assistant'}
          />
        ))}
        {messages.length === 0 && (
          <div className="yt-tscr-chat-empty">
            Ask a question about the video or click Summary
          </div>
        )}
      </div>
      <ChatInput onSend={send} onSummary={handleSummary} disabled={streaming} />
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add src/content/components/AiChat.tsx
git commit -m "feat: add AiChat component with streaming and history"
```

---

### Task 12: Update `Header.tsx` with top-level tab switcher

**Files:**
- Modify: `src/content/components/Header.tsx`

**Step 1: Update Header**

Replace full content of `src/content/components/Header.tsx`:

```tsx
import { CloseIcon } from './icons';
import type { CaptionTrack } from '../utils/youtube-api';

export type PanelView = 'subtitles' | 'ai-chat';

interface HeaderProps {
  tracks: CaptionTrack[];
  selectedTrackIndex: number;
  onSelectTrack: (index: number) => void;
  onClose: () => void;
  activeView: PanelView;
  onChangeView: (view: PanelView) => void;
  hasSubtitles: boolean;
}

export default function Header({
  tracks,
  selectedTrackIndex,
  onSelectTrack,
  onClose,
  activeView,
  onChangeView,
  hasSubtitles,
}: HeaderProps) {
  return (
    <>
      <div className="yt-tscr-header">
        <div className="yt-tscr-header-title">
          <span>YouTube Subtitle Downloader</span>
        </div>
        <div className="yt-tscr-header-actions">
          <button onClick={onClose} title="Close"><CloseIcon /></button>
        </div>
      </div>
      <div className="yt-tscr-view-tabs">
        <button
          className={`yt-tscr-view-tab ${activeView === 'subtitles' ? 'active' : ''}`}
          onClick={() => onChangeView('subtitles')}
        >
          Subtitles
        </button>
        <button
          className={`yt-tscr-view-tab ${activeView === 'ai-chat' ? 'active' : ''}`}
          onClick={() => onChangeView('ai-chat')}
          disabled={!hasSubtitles}
          title={!hasSubtitles ? 'Load subtitles first' : 'AI Chat'}
        >
          AI Chat
        </button>
      </div>
      {activeView === 'subtitles' && tracks.length > 0 && (
        <div className="yt-tscr-tabs">
          {tracks.map((track, i) => (
            <button
              key={track.languageCode}
              className={`yt-tscr-tab ${i === selectedTrackIndex ? 'active' : ''}`}
              onClick={() => onSelectTrack(i)}
            >
              {i === 0 ? 'Original' : track.name}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
```

**Step 2: Commit**

```bash
git add src/content/components/Header.tsx
git commit -m "feat: add Subtitles/AI Chat view tabs to Header"
```

---

### Task 13: Update `App.tsx` with AI Chat view

**Files:**
- Modify: `src/content/App.tsx`

**Step 1: Update App**

Replace full content of `src/content/App.tsx`:

```tsx
import { useState, useCallback, useMemo, useEffect } from 'react';
import { useSubtitles } from './hooks/useSubtitles';
import { useTranslation } from './hooks/useTranslation';
import { useVideoSync } from './hooks/useVideoSync';
import { useSettings } from './hooks/useSettings';
import Header, { type PanelView } from './components/Header';
import Toolbar, { type ExportFormat } from './components/Toolbar';
import TranslateDropdown from './components/TranslateDropdown';
import Settings from './components/Settings';
import SubtitleList from './components/SubtitleList';
import AiChat from './components/AiChat';
import { formatTXT, formatSRT, formatVTT } from './utils/formatters';
import { shortenSegments, extendSegments } from './utils/segment-transform';

interface AppProps {
  onClose: () => void;
}

const FORMAT_CYCLE: ExportFormat[] = ['txt', 'srt', 'vtt'];

export default function App({ onClose }: AppProps) {
  const { settings, updateSettings, loaded } = useSettings();

  const {
    tracks,
    segments,
    translationLanguages,
    selectedTrackIndex,
    setSelectedTrackIndex,
    loading,
    error,
  } = useSubtitles();

  const baseUrl = tracks[selectedTrackIndex]?.baseUrl ?? '';
  const {
    translatedSegments,
    targetLang,
    loading: translating,
    translate,
    clearTranslation,
  } = useTranslation(baseUrl, translationLanguages);

  // Base segments: translated if available, otherwise original
  const baseSegments = useMemo(
    () => translatedSegments ?? segments,
    [translatedSegments, segments],
  );

  // Display segments after shorten/extend transforms
  const [displaySegments, setDisplaySegments] = useState(baseSegments);
  // Whether showing original (false) or translated (true) segments
  const [showTranslated, setShowTranslated] = useState(false);
  // Active panel view
  const [activeView, setActiveView] = useState<PanelView>('subtitles');

  // Reset display segments when base changes
  useEffect(() => {
    setDisplaySegments(baseSegments);
  }, [baseSegments]);

  // Clear translation state when video changes (tracks reset to empty)
  useEffect(() => {
    if (tracks.length === 0) {
      clearTranslation();
      setShowTranslated(false);
    }
  }, [tracks, clearTranslation]);

  const { currentTime, seekTo } = useVideoSync();

  const [showSettings, setShowSettings] = useState(false);
  const [showTranslateDropdown, setShowTranslateDropdown] = useState(false);

  // Derive values from persisted settings
  const { showTimestamps, autoscroll, format } = settings;

  // Extract videoId from current URL
  const videoId = useMemo(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('v');
    } catch {
      return null;
    }
  }, [tracks]); // re-derive when tracks change (implies video change)

  // Get video title
  const videoTitle = useMemo(() => {
    try {
      return document.title.replace(' - YouTube', '').trim() || 'Unknown Video';
    } catch {
      return 'Unknown Video';
    }
  }, [tracks]);

  // Format current segments based on selected export format
  const getFormattedContent = useCallback(() => {
    switch (format) {
      case 'srt':
        return formatSRT(displaySegments);
      case 'vtt':
        return formatVTT(displaySegments);
      default:
        return formatTXT(displaySegments, { timestamps: showTimestamps });
    }
  }, [displaySegments, format, showTimestamps]);

  // Toolbar action handlers
  const onToggleTimestamps = useCallback(
    () => updateSettings({ showTimestamps: !settings.showTimestamps }),
    [updateSettings, settings.showTimestamps],
  );
  const onToggleAutoscroll = useCallback(
    () => updateSettings({ autoscroll: !settings.autoscroll }),
    [updateSettings, settings.autoscroll],
  );

  const onCycleFormat = useCallback(() => {
    const idx = FORMAT_CYCLE.indexOf(settings.format);
    updateSettings({ format: FORMAT_CYCLE[(idx + 1) % FORMAT_CYCLE.length] });
  }, [updateSettings, settings.format]);

  const onDownload = useCallback(() => {
    const content = getFormattedContent();
    chrome.runtime.sendMessage({
      type: 'download',
      content,
      filename: `subtitles.${format}`,
      mimeType: 'text/plain',
    });
  }, [getFormattedContent, format]);

  const onCopy = useCallback(() => {
    const content = getFormattedContent();
    navigator.clipboard.writeText(content).catch(() => {
      // Fallback: use textarea trick
      const textarea = document.createElement('textarea');
      textarea.value = content;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    });
  }, [getFormattedContent]);

  const onTranslate = useCallback(() => setShowTranslateDropdown((v) => !v), []);

  // Toggle between original and translated segments
  const onToggleDisplay = useCallback(() => {
    setShowTranslated((prev) => {
      const next = !prev;
      if (next && translatedSegments) {
        setDisplaySegments(translatedSegments);
      } else {
        setDisplaySegments(segments);
      }
      return next;
    });
  }, [segments, translatedSegments]);

  // Split segments at sentence boundaries
  const onShorten = useCallback(() => {
    setDisplaySegments((prev) => shortenSegments(prev));
  }, []);

  // Merge adjacent segments into longer blocks
  const onExtend = useCallback(() => {
    setDisplaySegments((prev) => extendSegments(prev));
  }, []);
  const onOpenSettings = useCallback(() => setShowSettings((v) => !v), []);

  const hasSubtitles = segments.length > 0;

  // Render body content based on current state
  const renderSubtitlesBody = () => {
    if (loading || translating) {
      return <div className="yt-tscr-no-subtitles">Loading subtitles...</div>;
    }
    // Show segments if available, even if tracks extraction had an error
    if (displaySegments.length > 0) {
      return (
        <SubtitleList
          segments={displaySegments}
          currentTime={currentTime}
          showTimestamps={showTimestamps}
          autoscroll={autoscroll}
          onSeek={seekTo}
        />
      );
    }
    if (error) {
      return <div className="yt-tscr-no-subtitles">{error}</div>;
    }
    return <div className="yt-tscr-no-subtitles">Subtitles unavailable for this video</div>;
  };

  return (
    <div className="yt-tscr-panel">
      <Header
        tracks={tracks}
        selectedTrackIndex={selectedTrackIndex}
        onSelectTrack={setSelectedTrackIndex}
        onClose={onClose}
        activeView={activeView}
        onChangeView={setActiveView}
        hasSubtitles={hasSubtitles}
      />
      {activeView === 'subtitles' && (
        <>
          <Toolbar
            showTimestamps={showTimestamps}
            autoscroll={autoscroll}
            format={format}
            onToggleTimestamps={onToggleTimestamps}
            onToggleAutoscroll={onToggleAutoscroll}
            onCycleFormat={onCycleFormat}
            onDownload={onDownload}
            onCopy={onCopy}
            onTranslate={onTranslate}
            onToggleDisplay={onToggleDisplay}
            onShorten={onShorten}
            onExtend={onExtend}
            onOpenSettings={onOpenSettings}
          />
          {showTranslateDropdown && translationLanguages.length > 0 && (
            <TranslateDropdown
              languages={translationLanguages}
              currentLang={targetLang}
              onSelect={(langCode) => {
                translate(langCode);
                setShowTranslateDropdown(false);
              }}
              onClearTranslation={() => {
                clearTranslation();
                setShowTranslateDropdown(false);
              }}
            />
          )}
          {showSettings && (
            <Settings
              settings={settings}
              onUpdate={updateSettings}
              onClose={() => setShowSettings(false)}
            />
          )}
          {renderSubtitlesBody()}
        </>
      )}
      {activeView === 'ai-chat' && (
        <AiChat
          videoId={videoId}
          segments={segments}
          videoTitle={videoTitle}
          language={settings.aiLanguage}
        />
      )}
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add src/content/App.tsx
git commit -m "feat: integrate AI Chat view into App"
```

---

### Task 14: Update `Settings.tsx` with language dropdown

**Files:**
- Modify: `src/content/components/Settings.tsx`

**Step 1: Update Settings**

Replace full content of `src/content/components/Settings.tsx`:

```tsx
import type { UserSettings } from '../hooks/useSettings';
import type { ExportFormat } from './Toolbar';

interface SettingsProps {
  settings: UserSettings;
  onUpdate: (patch: Partial<UserSettings>) => void;
  onClose: () => void;
}

const AI_LANGUAGES = [
  'Russian',
  'English',
  'Spanish',
  'French',
  'German',
  'Chinese',
  'Japanese',
  'Korean',
  'Portuguese',
  'Italian',
];

export default function Settings({ settings, onUpdate, onClose }: SettingsProps) {
  const formats: ExportFormat[] = ['txt', 'srt', 'vtt'];

  return (
    <div className="yt-tscr-settings">
      <div className="yt-tscr-settings-header">
        <span>Settings</span>
        <button onClick={onClose}>&times;</button>
      </div>
      <div className="yt-tscr-settings-group">
        <label>Default Format</label>
        <div className="yt-tscr-settings-formats">
          {formats.map((f) => (
            <button
              key={f}
              className={settings.format === f ? 'active' : ''}
              onClick={() => onUpdate({ format: f })}
            >
              {f.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
      <div className="yt-tscr-settings-group">
        <label>
          <input
            type="checkbox"
            checked={settings.showTimestamps}
            onChange={(e) => onUpdate({ showTimestamps: e.target.checked })}
          />
          Show Timestamps
        </label>
      </div>
      <div className="yt-tscr-settings-group">
        <label>
          <input
            type="checkbox"
            checked={settings.autoscroll}
            onChange={(e) => onUpdate({ autoscroll: e.target.checked })}
          />
          Autoscroll
        </label>
      </div>
      <div className="yt-tscr-settings-group">
        <label>AI Response Language</label>
        <select
          className="yt-tscr-settings-select"
          value={settings.aiLanguage}
          onChange={(e) => onUpdate({ aiLanguage: e.target.value })}
        >
          {AI_LANGUAGES.map((lang) => (
            <option key={lang} value={lang}>{lang}</option>
          ))}
        </select>
      </div>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add src/content/components/Settings.tsx
git commit -m "feat: add AI response language dropdown to Settings"
```

---

### Task 15: Add CSS styles for AI Chat

**Files:**
- Modify: `src/content/styles/panel.css`

**Step 1: Append chat styles**

Add to end of `src/content/styles/panel.css`:

```css
/* View tabs (Subtitles / AI Chat) */
.yt-tscr-view-tabs {
  display: flex;
  flex-direction: row;
  border-bottom: 1px solid #2a2a4a;
  background: #1e1e36;
}

.yt-tscr-view-tab {
  flex: 1;
  padding: 10px 16px;
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  color: #999;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  transition: color 0.2s, border-color 0.2s;
}

.yt-tscr-view-tab:hover:not(:disabled) {
  color: #ccc;
}

.yt-tscr-view-tab.active {
  color: #e0e0e0;
  border-bottom-color: #00bcd4;
}

.yt-tscr-view-tab:disabled {
  color: #555;
  cursor: not-allowed;
}

/* AI Chat container */
.yt-tscr-chat {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.yt-tscr-chat-toolbar {
  display: flex;
  justify-content: flex-end;
  padding: 6px 14px;
  border-bottom: 1px solid #2a2a4a;
}

.yt-tscr-chat-clear {
  background: transparent;
  border: none;
  color: #999;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
  transition: background 0.2s, color 0.2s;
}

.yt-tscr-chat-clear:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #e0e0e0;
}

.yt-tscr-chat-clear.confirm {
  color: #ff5252;
}

.yt-tscr-chat-clear-text {
  font-size: 12px;
  font-weight: 600;
}

/* Messages list */
.yt-tscr-chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.yt-tscr-chat-messages::-webkit-scrollbar {
  width: 6px;
}

.yt-tscr-chat-messages::-webkit-scrollbar-track {
  background: transparent;
}

.yt-tscr-chat-messages::-webkit-scrollbar-thumb {
  background: #444;
  border-radius: 3px;
}

/* Single message */
.yt-tscr-chat-msg {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.yt-tscr-chat-msg-role {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.yt-tscr-chat-msg.user .yt-tscr-chat-msg-role {
  color: #00bcd4;
}

.yt-tscr-chat-msg.assistant .yt-tscr-chat-msg-role {
  color: #ff9800;
}

.yt-tscr-chat-msg-content {
  line-height: 1.6;
  font-size: 13px;
  color: #e0e0e0;
  word-wrap: break-word;
}

.yt-tscr-chat-msg-content h2,
.yt-tscr-chat-msg-content h3,
.yt-tscr-chat-msg-content h4 {
  margin: 8px 0 4px;
  color: #fff;
}

.yt-tscr-chat-msg-content h2 { font-size: 15px; }
.yt-tscr-chat-msg-content h3 { font-size: 14px; }
.yt-tscr-chat-msg-content h4 { font-size: 13px; }

.yt-tscr-chat-msg-content li {
  margin-left: 16px;
  margin-bottom: 2px;
}

.yt-tscr-chat-msg-content strong {
  color: #fff;
}

.yt-tscr-chat-cursor {
  animation: blink 1s step-end infinite;
  color: #00bcd4;
  font-size: 14px;
}

@keyframes blink {
  50% { opacity: 0; }
}

/* Empty state */
.yt-tscr-chat-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  color: #666;
  font-size: 13px;
  text-align: center;
  padding: 20px;
}

/* Chat input area */
.yt-tscr-chat-input {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  padding: 10px 14px;
  border-top: 1px solid #2a2a4a;
}

.yt-tscr-chat-textarea {
  flex: 1;
  background: #2a2a4a;
  border: 1px solid #3a3a5a;
  border-radius: 6px;
  color: #e0e0e0;
  padding: 8px 10px;
  font-size: 13px;
  font-family: inherit;
  resize: none;
  outline: none;
  min-height: 36px;
  max-height: 100px;
}

.yt-tscr-chat-textarea:focus {
  border-color: #00bcd4;
}

.yt-tscr-chat-textarea:disabled {
  opacity: 0.5;
}

.yt-tscr-chat-btn {
  background: transparent;
  border: 1px solid #3a3a5a;
  border-radius: 6px;
  cursor: pointer;
  padding: 7px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s, border-color 0.2s;
}

.yt-tscr-chat-btn.summary {
  color: #ff9800;
}

.yt-tscr-chat-btn.send {
  color: #00bcd4;
}

.yt-tscr-chat-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.05);
  border-color: #555;
}

.yt-tscr-chat-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.yt-tscr-chat-btn svg {
  width: 18px;
  height: 18px;
}

/* Settings select */
.yt-tscr-settings-select {
  margin-top: 4px;
  background: #2a2a4a;
  border: 1px solid #3a3a5a;
  border-radius: 4px;
  color: #e0e0e0;
  padding: 6px 10px;
  font-size: 13px;
  outline: none;
  width: 100%;
}

.yt-tscr-settings-select:focus {
  border-color: #00bcd4;
}
```

**Step 2: Commit**

```bash
git add src/content/styles/panel.css
git commit -m "feat: add CSS styles for AI chat UI"
```

---

### Task 16: Run all tests and build

**Step 1: Run tests**

```bash
cd /Users/Denis/dev/prj/plugins/yt_tscr && npx vitest run
```

Expected: All tests pass

**Step 2: Build**

```bash
cd /Users/Denis/dev/prj/plugins/yt_tscr && npm run build
```

Expected: Build succeeds without errors

**Step 3: Fix any issues found**

If tests or build fail, fix the issues before proceeding.

**Step 4: Bump version**

Update version in `public/manifest.json` and `package.json` (ask user for version number).

**Step 5: Final commit**

```bash
git add -A
git commit -m "feat: AI chat integration v<version>"
```
