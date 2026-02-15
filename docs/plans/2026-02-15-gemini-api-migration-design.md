# Gemini API Migration Design

## Summary

Replace local native messaging host (Claude CLI) with direct Gemini API calls for AI chat functionality. API key stored in extension settings.

## Model

`gemini-2.5-flash-preview-09-2025`

## Decisions

- **API key storage:** `chrome.storage.local` (no sync)
- **Prompt format:** Structured messages — `systemInstruction` + `contents` array with roles
- **API call location:** Directly from side panel via `fetch` (no service worker proxy)
- **Streaming:** SSE (`alt=sse`) with `AbortController` for cancellation
- **No new dependencies** — native `fetch` + manual SSE parsing

## Files to Delete

- `src/content/utils/native-messaging.ts`
- `src/content/utils/installer-generator.ts`
- `src/content/components/NativeHostSetup.tsx`
- `native-host/` (entire directory)

## Files to Create

- `src/content/utils/gemini-api.ts` — Gemini API client with streaming

## Files to Modify

- `src/content/utils/prompt-builder.ts` — return `GeminiRequest` instead of string
- `src/content/hooks/useAiChat.ts` — use gemini-api instead of native-messaging
- `src/content/hooks/useSettings.ts` — add `geminiApiKey` field
- `src/content/components/AiChat.tsx` — remove connection check, add API key check
- `src/content/components/Settings.tsx` — add API key input field
- `src/content/App.tsx` — pass `apiKey` to AiChat
- `public/manifest.json` — remove `nativeMessaging`, add Gemini host permission

## Architecture

### gemini-api.ts

- Endpoint: `POST https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:streamGenerateContent?alt=sse&key=API_KEY`
- Request body: `{ systemInstruction, contents }`
- SSE stream parsing: extract `candidates[0].content.parts[0].text`
- Same callback interface as old native-messaging: `onChunk`, `onDone`, `onError`
- Returns cancel function (AbortController.abort)
- Error handling: 401/403 (invalid key), 429 (rate limit), network errors

### prompt-builder.ts

- `buildPrompt()` returns `GeminiRequest` with:
  - `systemInstruction`: role description + language + video title + full transcription
  - `contents`: chat history (`assistant` mapped to `model` role) + current user message
- History trimming preserved (max 50, trim to 40)

### Settings

- `geminiApiKey: string` in `UserSettings` (default: `''`)
- Password input with show/hide toggle
- Link to Google AI Studio for key generation

### AiChat.tsx

- No connection state machine — just check if `apiKey` is non-empty
- If empty: show "Enter your Gemini API key in Settings"
- Otherwise: render chat as before
