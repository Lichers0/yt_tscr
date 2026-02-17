import type { SubtitleSegment } from './youtube-api';
import type { GeminiRequest } from './gemini-api';
import type { OpenAIMessage } from './openai-api';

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

function buildSystemText(params: BuildPromptParams): string {
  const { segments, language, videoTitle } = params;
  const transcription = segments.map((s) => s.text).join('\n');

  return [
    'You are an assistant that analyzes YouTube video transcriptions.',
    `Respond in ${language}.`,
    `The video title is "${videoTitle}".`,
    '',
    'Below is the full transcription:',
    '---',
    transcription,
    '---',
  ].join('\n');
}

function trimHistory(history: ChatMessage[]): ChatMessage[] {
  return history.length > MAX_HISTORY_MESSAGES
    ? history.slice(-TRIM_TO_MESSAGES)
    : history;
}

export function buildOpenAIPrompt(params: BuildPromptParams): OpenAIMessage[] {
  const { history, userMessage } = params;
  const trimmed = trimHistory(history);

  const messages: OpenAIMessage[] = [
    { role: 'system', content: buildSystemText(params) },
  ];

  for (const msg of trimmed) {
    if (!msg.content) continue;
    messages.push({
      role: msg.role === 'user' ? 'user' : 'assistant',
      content: msg.content,
    });
  }

  messages.push({ role: 'user', content: userMessage });
  return messages;
}

export function buildPrompt(params: BuildPromptParams): GeminiRequest {
  const { history, userMessage } = params;

  const systemText = buildSystemText(params);
  const trimmedHistory = trimHistory(history);

  // Map chat history to Gemini contents format
  const contents: GeminiRequest['contents'] = [];
  for (const msg of trimmedHistory) {
    if (!msg.content) continue;
    contents.push({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.content }],
    });
  }

  // Add current user message
  contents.push({
    role: 'user',
    parts: [{ text: userMessage }],
  });

  return {
    systemInstruction: { parts: [{ text: systemText }] },
    contents,
  };
}
