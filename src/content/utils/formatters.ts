import type { SubtitleSegment } from './youtube-api';

type TimestampFormat = 'srt' | 'vtt';

/**
 * Format seconds into a full timestamp string (HH:MM:SS,mmm for SRT or HH:MM:SS.mmm for VTT).
 */
export function formatTimestamp(seconds: number, format: TimestampFormat): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);

  const sep = format === 'srt' ? ',' : '.';
  return (
    String(h).padStart(2, '0') +
    ':' +
    String(m).padStart(2, '0') +
    ':' +
    String(s).padStart(2, '0') +
    sep +
    String(ms).padStart(3, '0')
  );
}

/**
 * Format seconds into a short timestamp (M:SS).
 */
function formatShortTimestamp(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export interface TxtOptions {
  timestamps?: boolean;
}

/**
 * Format segments as plain text, optionally with short timestamps.
 */
export function formatTXT(segments: SubtitleSegment[], options?: TxtOptions): string {
  return segments
    .map((seg) =>
      options?.timestamps
        ? `${formatShortTimestamp(seg.start)} ${seg.text}`
        : seg.text,
    )
    .join('\n');
}

/**
 * Format segments as SRT subtitle file content.
 */
export function formatSRT(segments: SubtitleSegment[]): string {
  return segments
    .map((seg, i) => {
      const startTs = formatTimestamp(seg.start, 'srt');
      const endTs = formatTimestamp(seg.start + seg.duration, 'srt');
      return `${i + 1}\n${startTs} --> ${endTs}\n${seg.text}\n`;
    })
    .join('\n');
}

/**
 * Format segments as WebVTT subtitle file content.
 */
export function formatVTT(segments: SubtitleSegment[]): string {
  const body = segments
    .map((seg) => {
      const startTs = formatTimestamp(seg.start, 'vtt');
      const endTs = formatTimestamp(seg.start + seg.duration, 'vtt');
      return `${startTs} --> ${endTs}\n${seg.text}`;
    })
    .join('\n\n');

  return `WEBVTT\n\n${body}\n`;
}
