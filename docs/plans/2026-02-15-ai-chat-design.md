# AI Chat Integration Design

## Overview

Add an AI chat feature to the YouTube Subtitle Downloader extension.
After loading subtitles, the user can switch to an "AI Chat" tab in the Side Panel
to ask questions about the video content. Under the hood, the extension communicates
with a Native Messaging host that runs `claude -p` and streams responses back.

## Key Decisions

- **Communication:** Native Messaging (extension <-> Node.js host <-> `claude -p`)
- **UI location:** New tab inside existing Side Panel ("Subtitles | AI Chat")
- **Output:** Streaming (text appears as it generates)
- **CLI command:** Hardcoded `claude -p`
- **History:** Saved per-video in `chrome.storage.local`, with clear button
- **Summary:** On-demand via dedicated button (not automatic)
- **Context:** Full transcription + chat history sent in every request
- **Response language:** Configurable in Settings, default: Russian

## Architecture

```
Side Panel (React)          Native Host (Node.js)         Claude CLI
     |                            |                          |
     |-- send message ----------->|                          |
     |   {prompt, transcript,     |                          |
     |    history, lang}          |                          |
     |                            |-- spawn claude -p ------>|
     |                            |   stdin: full prompt      |
     |                            |                          |
     |  <-- stream chunks --------|<--- stdout chunks -------|
     |   partial text             |   text generation         |
     |                            |                          |
     |-- render incrementally     |                          |
     |-- save to history          |                          |
```

## Native Messaging Host

### Files

- `native-host/host.js` — Node.js script (~60 lines)
- `native-host/com.yt_tscr.ai_host.json` — Chrome NM manifest
- `scripts/install-native-host.sh` — Installation script (macOS/Linux)

### NM Manifest

```json
{
  "name": "com.yt_tscr.ai_host",
  "description": "YouTube Transcriber AI Host",
  "path": "/absolute/path/to/host.js",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://<extension-id>/"]
}
```

Manifest location:
- macOS: `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/`
- Linux: `~/.config/google-chrome/NativeMessagingHosts/`

### Host Protocol

Receives from extension:
- `{ action: "prompt", text: "..." }` — run claude -p with prompt
- `{ action: "cancel" }` — kill running process

Sends to extension:
- `{ type: "chunk", data: "..." }` — partial output
- `{ type: "done" }` — generation complete
- `{ type: "error", message: "..." }` — error occurred

## UI Design

### Tab Switcher in Header

```
+-- [Subtitles] [AI Chat] ---- [trash] --+
```

### Chat Layout

```
+-- [Subtitles] [AI Chat] ---- [trash] --+
|                                         |
|  +- AI --------------------------------+|
|  | Summary text...                     ||
|  +-------------------------------------+|
|                                         |
|  +- You -------------------------------+|
|  | What are the key points?            ||
|  +-------------------------------------+|
|                                         |
|  +- AI --------------------------------+|
|  | Streaming text... #                 ||
|  +-------------------------------------+|
|                                         |
+-----------------------------------------+
| [Type a question...    ] [S] [->]       |
+-----------------------------------------+
```

- **[trash]** — clear history (with inline confirm: changes to "Confirm?" for 3s)
- **[S]** — Summary button
- **[->]** — Send button
- Input and buttons disabled during generation
- Markdown rendered in responses (headings, lists, bold)
- Dark theme matching existing panel styles

## Prompt Construction

### Regular Question

```
System: You are an assistant that analyzes YouTube video transcriptions.
Respond in {language}. The video title is "{title}".

Below is the full transcription:
---
{transcription text, plain, without timestamps}
---

Conversation history:
User: {message 1}
Assistant: {response 1}

User: {current question}
```

### Summary Button

Sends as user message:
```
Provide a concise summary of this video, highlighting the key points.
```

Response saved to history like any other message.

### Optimizations

- Transcription as plain text (no timestamps) to save tokens
- History trimmed to last 20 pairs if >50 messages
- Video title from existing YouTube API data

## Settings

Add to existing Settings panel:
- **AI Response Language** — dropdown, default "Russian"

```typescript
interface UserSettings {
  format: 'txt' | 'srt' | 'vtt';
  showTimestamps: boolean;
  autoscroll: boolean;
  panelOpen: boolean;
  aiLanguage: string;  // NEW — default: 'Russian'
}
```

## Data Storage

```typescript
interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

// chrome.storage.local
// key: `chat_${videoId}` -> ChatMessage[]
```

## Error Handling

- `claude` not installed — show installation instructions in chat
- Native Host not registered — show setup instructions on connectNative error
- `claude` process crash — display error message in chat
- No transcription loaded — "AI Chat" tab disabled, tooltip: "Load subtitles first"
- SPA navigation (video change) — switch to new video's history
- Message sent during generation — send button disabled
- Panel closed during generation — unfinished response saved as-is
- Clear history — inline confirm (button changes to "Confirm?" for 3s)

## New Files

```
native-host/
  host.js
  com.yt_tscr.ai_host.json
scripts/
  install-native-host.sh
src/content/
  components/
    AiChat.tsx
    ChatMessage.tsx
    ChatInput.tsx
  hooks/
    useAiChat.ts
    useChatHistory.ts
  utils/
    native-messaging.ts
    prompt-builder.ts
```

## Modified Files

```
public/manifest.json          — + "nativeMessaging" permission
src/content/App.tsx           — + Subtitles / AI Chat tab switcher
src/content/components/
  Header.tsx                  — + top-level tabs
  Settings.tsx                — + AI Response Language field
src/content/hooks/
  useSettings.ts              — + aiLanguage in UserSettings
src/content/utils/styles/
  panel.css                   — + chat styles
```

## Unchanged

service-worker, useSubtitles, useVideoSync, formatters, segment-transform
