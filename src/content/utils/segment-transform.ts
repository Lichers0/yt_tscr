import type { SubtitleSegment } from './youtube-api';

/**
 * Split segments at sentence boundaries (`.`, `!`, `?`).
 * If a segment contains multiple sentences, each gets its own sub-segment
 * with proportionally divided duration.
 */
export function shortenSegments(segments: SubtitleSegment[]): SubtitleSegment[] {
  return segments.flatMap((seg) => {
    const sentences = seg.text.split(/(?<=[.!?])\s+/);
    if (sentences.length <= 1) return [seg];
    let offset = 0;
    const partDuration = seg.duration / sentences.length;
    return sentences.map((text) => {
      const part: SubtitleSegment = {
        start: seg.start + offset,
        duration: partDuration,
        text: text.trim(),
      };
      offset += partDuration;
      return part;
    });
  });
}

/**
 * Merge adjacent segments into longer blocks.
 * Groups `mergeCount` consecutive segments together,
 * combining their text and spanning their time range.
 */
export function extendSegments(
  segments: SubtitleSegment[],
  mergeCount: number = 2,
): SubtitleSegment[] {
  const result: SubtitleSegment[] = [];
  for (let i = 0; i < segments.length; i += mergeCount) {
    const group = segments.slice(i, i + mergeCount);
    const first = group[0];
    const last = group[group.length - 1];
    result.push({
      start: first.start,
      duration: last.start + last.duration - first.start,
      text: group.map((s) => s.text).join(' '),
    });
  }
  return result;
}
