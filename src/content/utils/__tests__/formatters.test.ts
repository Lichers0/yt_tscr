import { describe, it, expect } from 'vitest';
import { formatTXT, formatSRT, formatVTT, formatTimestamp } from '../formatters';
import type { SubtitleSegment } from '../youtube-api';

const segments: SubtitleSegment[] = [
  { start: 0, duration: 5.2, text: 'Hello everyone' },
  { start: 5.2, duration: 3.8, text: 'Welcome to this video' },
  { start: 62.5, duration: 4.0, text: 'Let us begin' },
];

describe('formatTimestamp', () => {
  it('formats seconds to SRT timestamp', () => {
    expect(formatTimestamp(0, 'srt')).toBe('00:00:00,000');
    expect(formatTimestamp(62.5, 'srt')).toBe('00:01:02,500');
    expect(formatTimestamp(3661.123, 'srt')).toBe('01:01:01,123');
  });

  it('formats seconds to VTT timestamp', () => {
    expect(formatTimestamp(0, 'vtt')).toBe('00:00:00.000');
    expect(formatTimestamp(62.5, 'vtt')).toBe('00:01:02.500');
  });

  it('handles millisecond overflow at boundaries', () => {
    expect(formatTimestamp(0.9999, 'srt')).toBe('00:00:01,000');
    expect(formatTimestamp(59.9999, 'srt')).toBe('00:01:00,000');
    expect(formatTimestamp(3599.9999, 'srt')).toBe('01:00:00,000');
  });
});

describe('formatTXT', () => {
  it('outputs plain text without timestamps', () => {
    const result = formatTXT(segments);
    expect(result).toBe('Hello everyone\nWelcome to this video\nLet us begin');
  });

  it('outputs text with timestamps when option set', () => {
    const result = formatTXT(segments, { timestamps: true });
    expect(result).toBe(
      '0:00 Hello everyone\n0:05 Welcome to this video\n1:02 Let us begin',
    );
  });

  it('handles empty segments', () => {
    expect(formatTXT([])).toBe('');
  });
});

describe('formatSRT', () => {
  it('outputs valid SRT format', () => {
    const result = formatSRT(segments);
    const expected = [
      '1',
      '00:00:00,000 --> 00:00:05,200',
      'Hello everyone',
      '',
      '2',
      '00:00:05,200 --> 00:00:09,000',
      'Welcome to this video',
      '',
      '3',
      '00:01:02,500 --> 00:01:06,500',
      'Let us begin',
      '',
    ].join('\n');
    expect(result).toBe(expected);
  });
});

describe('formatVTT', () => {
  it('outputs valid VTT format with WEBVTT header', () => {
    const result = formatVTT(segments);
    expect(result).toMatch(/^WEBVTT\n\n/);
    expect(result).toContain('00:00:00.000 --> 00:00:05.200');
    expect(result).toContain('Hello everyone');
  });
});
