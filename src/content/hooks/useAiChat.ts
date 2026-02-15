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
