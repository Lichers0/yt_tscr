import { describe, it, expect } from 'vitest';
import { buildPrompt } from '../prompt-builder';
import type { SubtitleSegment } from '../youtube-api';

describe('buildPrompt', () => {
  const segments: SubtitleSegment[] = [
    { start: 0, duration: 2, text: 'Hello world' },
    { start: 2, duration: 3, text: 'This is a test' },
  ];

  it('should build request with systemInstruction and user message', () => {
    const result = buildPrompt({
      segments,
      history: [],
      userMessage: 'What is this about?',
      language: 'Russian',
      videoTitle: 'Test Video',
    });

    const systemText = result.systemInstruction.parts[0].text;
    expect(systemText).toContain('Respond in Russian');
    expect(systemText).toContain('Test Video');
    expect(systemText).toContain('Hello world');
    expect(systemText).toContain('This is a test');

    // Only user message in contents (no history)
    expect(result.contents).toHaveLength(1);
    expect(result.contents[0].role).toBe('user');
    expect(result.contents[0].parts[0].text).toBe('What is this about?');
  });

  it('should include conversation history in contents', () => {
    const result = buildPrompt({
      segments,
      history: [
        { role: 'user', content: 'Summarize' },
        { role: 'assistant', content: 'This video is about testing' },
      ],
      userMessage: 'Tell me more',
      language: 'English',
      videoTitle: 'Test',
    });

    // 2 history messages + 1 current user message
    expect(result.contents).toHaveLength(3);
    expect(result.contents[0]).toEqual({ role: 'user', parts: [{ text: 'Summarize' }] });
    expect(result.contents[1]).toEqual({ role: 'model', parts: [{ text: 'This video is about testing' }] });
    expect(result.contents[2]).toEqual({ role: 'user', parts: [{ text: 'Tell me more' }] });
  });

  it('should trim history to last 20 pairs when over 50 messages', () => {
    const longHistory = [];
    for (let i = 0; i < 60; i++) {
      longHistory.push({ role: i % 2 === 0 ? 'user' as const : 'assistant' as const, content: `msg ${i}` });
    }

    const result = buildPrompt({
      segments,
      history: longHistory,
      userMessage: 'Next question',
      language: 'Russian',
      videoTitle: 'Test',
    });

    // 40 trimmed history + 1 current user message = 41
    expect(result.contents).toHaveLength(41);

    const allTexts = result.contents.map((c) => c.parts[0].text);
    expect(allTexts).toContain('msg 59');
    expect(allTexts).toContain('msg 20');
    expect(allTexts).not.toContain('msg 0');
    expect(allTexts).not.toContain('msg 19');
  });

  it('should strip timestamps from transcription', () => {
    const result = buildPrompt({
      segments,
      history: [],
      userMessage: 'Question',
      language: 'Russian',
      videoTitle: 'Test',
    });

    const systemText = result.systemInstruction.parts[0].text;
    expect(systemText).not.toMatch(/0:00/);
    expect(systemText).not.toMatch(/0:02/);
  });
});
