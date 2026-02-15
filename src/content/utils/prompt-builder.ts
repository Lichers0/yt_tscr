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
