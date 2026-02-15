// Gemini API client with SSE streaming

const MODEL = 'gemini-2.5-flash-preview-09-2025';
const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

export interface GeminiRequest {
  systemInstruction: { parts: { text: string }[] };
  contents: { role: 'user' | 'model'; parts: { text: string }[] }[];
}

export interface StreamCallbacks {
  onChunk: (text: string) => void;
  onDone: () => void;
  onError: (message: string) => void;
}

function parseErrorMessage(status: number, body: string): string {
  try {
    const json = JSON.parse(body);
    const msg = json.error?.message || body;
    if (status === 400) return `Bad request: ${msg}`;
    if (status === 401 || status === 403) return `Invalid API key: ${msg}`;
    if (status === 429) return `Rate limit exceeded. Try again later.`;
    return `API error (${status}): ${msg}`;
  } catch {
    return `API error (${status}): ${body}`;
  }
}

export function sendPrompt(
  apiKey: string,
  request: GeminiRequest,
  callbacks: StreamCallbacks,
): () => void {
  const controller = new AbortController();
  const url = `${BASE_URL}/${MODEL}:streamGenerateContent?alt=sse&key=${apiKey}`;

  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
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
            const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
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
