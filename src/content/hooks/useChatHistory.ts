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
