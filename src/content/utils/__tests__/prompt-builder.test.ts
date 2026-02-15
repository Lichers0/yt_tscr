import { describe, it, expect } from 'vitest';
import { buildPrompt } from '../prompt-builder';
import type { SubtitleSegment } from '../youtube-api';

describe('buildPrompt', () => {
  const segments: SubtitleSegment[] = [
    { start: 0, duration: 2, text: 'Hello world' },
    { start: 2, duration: 3, text: 'This is a test' },
  ];

  it('should build prompt with transcription and user question', () => {
    const result = buildPrompt({
      segments,
      history: [],
      userMessage: 'What is this about?',
      language: 'Russian',
      videoTitle: 'Test Video',
    });

    expect(result).toContain('Respond in Russian');
    expect(result).toContain('Test Video');
    expect(result).toContain('Hello world');
    expect(result).toContain('This is a test');
    expect(result).toContain('What is this about?');
    expect(result).not.toContain('Conversation history:');
  });

  it('should include conversation history', () => {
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

    expect(result).toContain('Conversation history:');
    expect(result).toContain('User: Summarize');
    expect(result).toContain('Assistant: This video is about testing');
    expect(result).toContain('User: Tell me more');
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

    // Last 40 messages (20 pairs) should be present, earlier ones should not
    expect(result).toContain('msg 59');
    expect(result).toContain('msg 20');
    expect(result).not.toContain('msg 0');
    expect(result).not.toContain('msg 19');
  });

  it('should strip timestamps from transcription', () => {
    const result = buildPrompt({
      segments,
      history: [],
      userMessage: 'Question',
      language: 'Russian',
      videoTitle: 'Test',
    });

    expect(result).not.toMatch(/0:00/);
    expect(result).not.toMatch(/0:02/);
  });
});
