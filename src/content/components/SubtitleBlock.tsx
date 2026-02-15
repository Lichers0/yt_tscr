import type { Ref } from 'react';
import { SpeechBubbleIcon } from './icons';

interface SubtitleBlockProps {
  ref?: Ref<HTMLDivElement>;
  time: string;
  text: string;
  isActive: boolean;
  showTimestamp: boolean;
  onClick: () => void;
}

// Single subtitle entry with optional timestamp and active highlight
export default function SubtitleBlock({
  ref,
  time,
  text,
  isActive,
  showTimestamp,
  onClick,
}: SubtitleBlockProps) {
  return (
    <div
      ref={ref}
      className={`yt-tscr-subtitle-block ${isActive ? 'active' : ''}`}
      onClick={onClick}
    >
      <span className="yt-tscr-subtitle-icon"><SpeechBubbleIcon /></span>
      {showTimestamp && <span className="yt-tscr-subtitle-time">{time}</span>}
      <span className="yt-tscr-subtitle-text">{text}</span>
    </div>
  );
}
