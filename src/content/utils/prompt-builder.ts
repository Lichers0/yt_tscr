import type { SubtitleSegment } from './youtube-api';
import type { GeminiRequest } from './gemini-api';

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

export function buildPrompt(params: BuildPromptParams): GeminiRequest {
  const { segments, history, userMessage, language, videoTitle } = params;

  const transcription = segments.map((s) => s.text).join('\n');

  const systemText = [
    'You are an assistant that analyzes YouTube video transcriptions.',
    `Respond in ${language}.`,
    `The video title is "${videoTitle}".`,
    '',
    'Below is the full transcription:',
    '---',
    transcription,
    '---',
  ].join('\n');

  // Trim history if too long
  const trimmedHistory =
    history.length > MAX_HISTORY_MESSAGES
      ? history.slice(-TRIM_TO_MESSAGES)
      : history;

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
