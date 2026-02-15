import { useState, useCallback } from 'react';
import { SendIcon, SummaryIcon } from './icons';

interface ChatInputProps {
  onSend: (message: string) => void;
  onSummary: () => void;
  disabled: boolean;
}

const SUMMARY_PROMPT = 'Provide a concise summary of this video, highlighting the key points.';

export default function ChatInput({ onSend, onSummary, disabled }: ChatInputProps) {
  const [text, setText] = useState('');

  const handleSend = useCallback(() => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText('');
  }, [text, disabled, onSend]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend],
  );

  const handleSummary = useCallback(() => {
    if (disabled) return;
    onSummary();
  }, [disabled, onSummary]);

  return (
    <div className="yt-tscr-chat-input">
      <textarea
        className="yt-tscr-chat-textarea"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Ask a question..."
        disabled={disabled}
        rows={1}
      />
      <button
        className="yt-tscr-chat-btn summary"
        onClick={handleSummary}
        disabled={disabled}
        title="Summary"
      >
        <SummaryIcon />
      </button>
      <button
        className="yt-tscr-chat-btn send"
        onClick={handleSend}
        disabled={disabled || !text.trim()}
        title="Send"
      >
        <SendIcon />
      </button>
    </div>
  );
}

export { SUMMARY_PROMPT };
