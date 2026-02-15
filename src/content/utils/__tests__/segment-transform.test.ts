import { describe, it, expect } from 'vitest';
import { shortenSegments, extendSegments } from '../segment-transform';

const segments = [
  { start: 0, duration: 3, text: 'Hello' },
  { start: 3, duration: 3, text: 'world' },
  { start: 6, duration: 3, text: 'foo' },
  { start: 9, duration: 3, text: 'bar' },
];

describe('shortenSegments', () => {
  it('keeps segments as-is if already short', () => {
    const result = shortenSegments(segments);
    expect(result.length).toBeGreaterThanOrEqual(segments.length);
  });

  it('splits segments with multiple sentences', () => {
    const input = [{ start: 0, duration: 6, text: 'First sentence. Second sentence.' }];
    const result = shortenSegments(input);
    expect(result.length).toBe(2);
    expect(result[0].text).toBe('First sentence.');
    expect(result[1].text).toBe('Second sentence.');
  });
});

describe('extendSegments', () => {
  it('merges adjacent segments into longer blocks', () => {
    const result = extendSegments(segments, 2);
    expect(result.length).toBe(2);
    expect(result[0].text).toBe('Hello world');
    expect(result[0].start).toBe(0);
    expect(result[0].duration).toBe(6);
  });

  it('handles non-even segment count', () => {
    const input = [
      { start: 0, duration: 3, text: 'a' },
      { start: 3, duration: 3, text: 'b' },
      { start: 6, duration: 3, text: 'c' },
    ];
    const result = extendSegments(input, 2);
    expect(result.length).toBe(2);
    expect(result[0].text).toBe('a b');
    expect(result[1].text).toBe('c');
  });

  it('returns empty array for empty input', () => {
    expect(extendSegments([], 2)).toEqual([]);
  });
});
