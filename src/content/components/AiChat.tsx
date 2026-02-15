import { useEffect, useRef, useState, useCallback } from 'react';
import { useAiChat } from '../hooks/useAiChat';
import { checkConnection } from '../utils/native-messaging';
import ChatMessage from './ChatMessage';
import ChatInput, { SUMMARY_PROMPT } from './ChatInput';
import NativeHostSetup from './NativeHostSetup';
import { TrashIcon } from './icons';
import type { SubtitleSegment } from '../utils/youtube-api';

interface AiChatProps {
  videoId: string | null;
  segments: SubtitleSegment[];
  videoTitle: string;
  language: string;
}

type ConnectionState = 'checking' | 'connected' | 'not-connected';

export default function AiChat({ videoId, segments, videoTitle, language }: AiChatProps) {
  const { messages, streaming, send, clearHistory } = useAiChat({
    videoId,
    segments,
    videoTitle,
    language,
  });

  const [connectionState, setConnectionState] = useState<ConnectionState>('checking');
  const listRef = useRef<HTMLDivElement>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const confirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Check native host connection on mount
  useEffect(() => {
    checkConnection().then((connected) => {
      setConnectionState(connected ? 'connected' : 'not-connected');
    });
  }, []);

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

  const handleConnected = useCallback(() => {
    setConnectionState('connected');
  }, []);

  if (!videoId || segments.length === 0) {
    return (
      <div className="yt-tscr-no-subtitles">
        Load subtitles first to use AI Chat
      </div>
    );
  }

  if (connectionState === 'checking') {
    return (
      <div className="yt-tscr-no-subtitles">
        Checking AI host connection...
      </div>
    );
  }

  if (connectionState === 'not-connected') {
    return <NativeHostSetup onConnected={handleConnected} />;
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
