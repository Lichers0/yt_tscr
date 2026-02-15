import { useRef, useEffect } from 'react';
import SubtitleBlock from './SubtitleBlock';
import type { SubtitleSegment } from '../utils/youtube-api';

interface SubtitleListProps {
  segments: SubtitleSegment[];
  currentTime: number;
  showTimestamps: boolean;
  autoscroll: boolean;
  onSeek: (time: number) => void;
}

// Format seconds into m:ss display
function formatShortTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Find the index of the currently active subtitle segment
function findActiveIndex(segments: SubtitleSegment[], currentTime: number): number {
  for (let i = segments.length - 1; i >= 0; i--) {
    if (currentTime >= segments[i].start) return i;
  }
  return -1;
}

// Scrollable list of subtitle blocks synced to video playback
export default function SubtitleList({
  segments, currentTime, showTimestamps, autoscroll, onSeek,
}: SubtitleListProps) {
  const activeIndex = findActiveIndex(segments, currentTime);
  const activeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (autoscroll && activeRef.current) {
      activeRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeIndex, autoscroll]);

  return (
    <div className="yt-tscr-subtitle-list">
      {segments.map((seg, i) => (
        <SubtitleBlock
          key={i}
          ref={i === activeIndex ? activeRef : undefined}
          time={formatShortTime(seg.start)}
          text={seg.text}
          isActive={i === activeIndex}
          showTimestamp={showTimestamps}
          onClick={() => onSeek(seg.start)}
        />
      ))}
    </div>
  );
}
