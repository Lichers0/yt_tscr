// OpenAI API client with SSE streaming

import type { StreamCallbacks } from './gemini-api';

const MODEL = 'gpt-4o-mini';
const BASE_URL = 'https://api.openai.com/v1/chat/completions';

export interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

function parseErrorMessage(status: number, body: string): string {
  try {
    const json = JSON.parse(body);
    const msg = json.error?.message || body;
    if (status === 400) return `Bad request: ${msg}`;
    if (status === 401) return `Invalid API key: ${msg}`;
    if (status === 429) return `Rate limit exceeded. Try again later.`;
    return `API error (${status}): ${msg}`;
  } catch {
    return `API error (${status}): ${body}`;
  }
}

export function sendPromptOpenAI(
  apiKey: string,
  messages: OpenAIMessage[],
  callbacks: StreamCallbacks,
): () => void {
  const controller = new AbortController();

  fetch(BASE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages,
      stream: true,
    }),
    signal: controller.signal,
  })
    .then(async (response) => {
      if (!response.ok) {
        const body = await response.text();
        callbacks.onError(parseErrorMessage(response.status, body));
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        callbacks.onError('No response body');
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        // Keep last potentially incomplete line in buffer
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr || jsonStr === '[DONE]') continue;

          try {
            const parsed = JSON.parse(jsonStr);
            const text = parsed.choices?.[0]?.delta?.content;
            if (text) {
              callbacks.onChunk(text);
            }
          } catch {
            // Skip malformed JSON chunks
          }
        }
      }

      callbacks.onDone();
    })
    .catch((err) => {
      if (err.name === 'AbortError') {
        callbacks.onDone();
        return;
      }
      callbacks.onError(err.message || 'Network error');
    });

  return () => controller.abort();
}
