# YouTube Subtitle Downloader — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a Chrome extension that displays and downloads YouTube subtitles via a sidebar panel with video sync, translation, and export to TXT/SRT/VTT.

**Architecture:** Content script injects a button into YouTube player controls. Clicking it opens a React sidebar panel rendered in Shadow DOM. The panel fetches subtitle tracks from YouTube's internal API, displays them synced with video playback, and supports download/copy in multiple formats. Background service worker handles file downloads.

**Tech Stack:** Vite, React 18, TypeScript, Chrome Manifest V3, Vitest (testing), Shadow DOM

---

### Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `manifest.json`
- Create: `src/background/service-worker.ts`
- Create: `src/content/index.tsx`
- Create: `public/icons/icon16.png`, `icon48.png`, `icon128.png`

**Step 1: Initialize package.json**

```bash
cd /Users/Denis/dev/prj/plugins/yt_tscr
npm init -y
```

**Step 2: Install dependencies**

```bash
npm install react react-dom
npm install -D typescript @types/react @types/react-dom @types/chrome vite vitest @vitejs/plugin-react
```

**Step 3: Create tsconfig.json**

Create `tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "outDir": "dist",
    "rootDir": "src",
    "types": ["chrome", "vitest/globals"]
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

**Step 4: Create vite.config.ts**

Create `vite.config.ts`:
```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        content: resolve(__dirname, 'src/content/index.tsx'),
        'service-worker': resolve(__dirname, 'src/background/service-worker.ts'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: '[name].js',
        assetFileNames: '[name].[ext]',
      },
    },
    outDir: 'dist',
    emptyDirFirst: true,
  },
});
```

**Step 5: Create manifest.json**

Create `manifest.json`:
```json
{
  "manifest_version": 3,
  "name": "YouTube Subtitle Downloader",
  "version": "0.1.0",
  "description": "Download and view YouTube subtitles with video sync",
  "permissions": ["activeTab", "storage", "downloads"],
  "host_permissions": ["https://www.youtube.com/*"],
  "background": {
    "service_worker": "service-worker.js"
  },
  "content_scripts": [
    {
      "matches": ["https://www.youtube.com/watch*"],
      "js": ["content.js"],
      "run_at": "document_idle"
    }
  ],
  "icons": {
    "16": "icons/icon16.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  }
}
```

**Step 6: Create placeholder files**

Create `src/background/service-worker.ts`:
```ts
chrome.runtime.onInstalled.addListener(() => {
  console.log('YouTube Subtitle Downloader installed');
});
```

Create `src/content/index.tsx`:
```tsx
console.log('YouTube Subtitle Downloader: content script loaded');
```

Create placeholder icon files in `public/icons/` (simple colored squares — replace later).

**Step 7: Add build scripts to package.json**

Add to `package.json` scripts:
```json
{
  "scripts": {
    "dev": "vite build --watch",
    "build": "vite build",
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

**Step 8: Build and verify**

```bash
npm run build
```

Expected: `dist/` directory with `content.js`, `service-worker.js`. No errors.

**Step 9: Commit**

```bash
git add -A
git commit -m "feat: project scaffolding with Vite + React + TypeScript + MV3"
```

---

### Task 2: YouTube API Utility — Extract Subtitle Tracks

**Files:**
- Create: `src/content/utils/youtube-api.ts`
- Create: `src/content/utils/__tests__/youtube-api.test.ts`

**Step 1: Write failing tests**

Create `src/content/utils/__tests__/youtube-api.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { extractCaptionTracks, extractTranslationLanguages, buildTimedTextUrl } from '../youtube-api';

const mockPlayerResponse = {
  captions: {
    playerCaptionsTracklistRenderer: {
      captionTracks: [
        {
          baseUrl: 'https://www.youtube.com/api/timedtext?v=abc&lang=en',
          name: { simpleText: 'English' },
          languageCode: 'en',
          kind: '',
        },
        {
          baseUrl: 'https://www.youtube.com/api/timedtext?v=abc&lang=ru',
          name: { simpleText: 'Russian (auto-generated)' },
          languageCode: 'ru',
          kind: 'asr',
        },
      ],
      translationLanguages: [
        { languageCode: 'fr', languageName: { simpleText: 'French' } },
        { languageCode: 'de', languageName: { simpleText: 'German' } },
      ],
    },
  },
};

describe('extractCaptionTracks', () => {
  it('extracts caption tracks from player response', () => {
    const tracks = extractCaptionTracks(mockPlayerResponse);
    expect(tracks).toHaveLength(2);
    expect(tracks[0]).toEqual({
      baseUrl: 'https://www.youtube.com/api/timedtext?v=abc&lang=en',
      name: 'English',
      languageCode: 'en',
      isAutoGenerated: false,
    });
    expect(tracks[1]).toEqual({
      baseUrl: 'https://www.youtube.com/api/timedtext?v=abc&lang=ru',
      name: 'Russian (auto-generated)',
      languageCode: 'ru',
      isAutoGenerated: true,
    });
  });

  it('returns empty array when no captions available', () => {
    expect(extractCaptionTracks({})).toEqual([]);
    expect(extractCaptionTracks({ captions: {} })).toEqual([]);
  });
});

describe('extractTranslationLanguages', () => {
  it('extracts translation languages', () => {
    const langs = extractTranslationLanguages(mockPlayerResponse);
    expect(langs).toEqual([
      { code: 'fr', name: 'French' },
      { code: 'de', name: 'German' },
    ]);
  });

  it('returns empty array when no translations available', () => {
    expect(extractTranslationLanguages({})).toEqual([]);
  });
});

describe('buildTimedTextUrl', () => {
  it('builds URL without translation', () => {
    const url = buildTimedTextUrl('https://www.youtube.com/api/timedtext?v=abc&lang=en');
    expect(url).toBe('https://www.youtube.com/api/timedtext?v=abc&lang=en&fmt=json3');
  });

  it('builds URL with translation language', () => {
    const url = buildTimedTextUrl('https://www.youtube.com/api/timedtext?v=abc&lang=en', 'fr');
    expect(url).toBe('https://www.youtube.com/api/timedtext?v=abc&lang=en&fmt=json3&tlang=fr');
  });
});
```

**Step 2: Run test to verify it fails**

```bash
npx vitest run src/content/utils/__tests__/youtube-api.test.ts
```

Expected: FAIL — module not found.

**Step 3: Write implementation**

Create `src/content/utils/youtube-api.ts`:
```ts
export interface CaptionTrack {
  baseUrl: string;
  name: string;
  languageCode: string;
  isAutoGenerated: boolean;
}

export interface TranslationLanguage {
  code: string;
  name: string;
}

export interface SubtitleSegment {
  start: number;
  duration: number;
  text: string;
}

export function extractCaptionTracks(playerResponse: any): CaptionTrack[] {
  const tracks =
    playerResponse?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
  if (!Array.isArray(tracks)) return [];

  return tracks.map((track: any) => ({
    baseUrl: track.baseUrl,
    name: track.name?.simpleText ?? '',
    languageCode: track.languageCode,
    isAutoGenerated: track.kind === 'asr',
  }));
}

export function extractTranslationLanguages(playerResponse: any): TranslationLanguage[] {
  const langs =
    playerResponse?.captions?.playerCaptionsTracklistRenderer?.translationLanguages;
  if (!Array.isArray(langs)) return [];

  return langs.map((lang: any) => ({
    code: lang.languageCode,
    name: lang.languageName?.simpleText ?? '',
  }));
}

export function buildTimedTextUrl(baseUrl: string, tlang?: string): string {
  const url = new URL(baseUrl);
  url.searchParams.set('fmt', 'json3');
  if (tlang) url.searchParams.set('tlang', tlang);
  return url.toString();
}

export function getPlayerResponseFromPage(): any | null {
  const scripts = document.querySelectorAll('script');
  for (const script of scripts) {
    const text = script.textContent ?? '';
    const match = text.match(/ytInitialPlayerResponse\s*=\s*(\{.+?\});/s);
    if (match) {
      try {
        return JSON.parse(match[1]);
      } catch {
        continue;
      }
    }
  }
  return null;
}

export async function fetchSubtitleSegments(
  baseUrl: string,
  tlang?: string,
): Promise<SubtitleSegment[]> {
  const url = buildTimedTextUrl(baseUrl, tlang);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to fetch subtitles: ${response.status}`);

  const data = await response.json();
  const events = data?.events;
  if (!Array.isArray(events)) return [];

  return events
    .filter((e: any) => e.segs && e.tStartMs !== undefined)
    .map((e: any) => ({
      start: e.tStartMs / 1000,
      duration: (e.dDurationMs ?? 0) / 1000,
      text: e.segs.map((s: any) => s.utf8).join(''),
    }))
    .filter((s: SubtitleSegment) => s.text.trim().length > 0);
}
```

**Step 4: Run tests to verify they pass**

```bash
npx vitest run src/content/utils/__tests__/youtube-api.test.ts
```

Expected: All 5 tests PASS.

**Step 5: Commit**

```bash
git add src/content/utils/
git commit -m "feat: YouTube API utility for extracting caption tracks and subtitles"
```

---

### Task 3: Subtitle Formatters — TXT, SRT, VTT

**Files:**
- Create: `src/content/utils/formatters.ts`
- Create: `src/content/utils/__tests__/formatters.test.ts`

**Step 1: Write failing tests**

Create `src/content/utils/__tests__/formatters.test.ts`:
```ts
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
```

**Step 2: Run test to verify it fails**

```bash
npx vitest run src/content/utils/__tests__/formatters.test.ts
```

Expected: FAIL — module not found.

**Step 3: Write implementation**

Create `src/content/utils/formatters.ts`:
```ts
import type { SubtitleSegment } from './youtube-api';

type TimestampFormat = 'srt' | 'vtt';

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

function formatShortTimestamp(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export interface TxtOptions {
  timestamps?: boolean;
}

export function formatTXT(segments: SubtitleSegment[], options?: TxtOptions): string {
  return segments
    .map((seg) =>
      options?.timestamps
        ? `${formatShortTimestamp(seg.start)} ${seg.text}`
        : seg.text,
    )
    .join('\n');
}

export function formatSRT(segments: SubtitleSegment[]): string {
  return segments
    .map((seg, i) => {
      const startTs = formatTimestamp(seg.start, 'srt');
      const endTs = formatTimestamp(seg.start + seg.duration, 'srt');
      return `${i + 1}\n${startTs} --> ${endTs}\n${seg.text}\n`;
    })
    .join('\n');
}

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
```

**Step 4: Run tests to verify they pass**

```bash
npx vitest run src/content/utils/__tests__/formatters.test.ts
```

Expected: All 7 tests PASS.

**Step 5: Commit**

```bash
git add src/content/utils/formatters.ts src/content/utils/__tests__/formatters.test.ts
git commit -m "feat: subtitle formatters for TXT, SRT, VTT export"
```

---

### Task 4: DOM Injection — Player Button

**Files:**
- Create: `src/content/utils/dom-inject.ts`

**Step 1: Implement button injection**

Create `src/content/utils/dom-inject.ts`:
```ts
const BUTTON_ID = 'yt-tscr-btn';

const SUBTITLE_SVG = `
<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
  <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 14H4V6h16v12zM6 10h2v2H6zm0 4h8v2H6zm10 0h2v2h-2zm-6-4h8v2h-8z"/>
</svg>`;

export function injectPlayerButton(onClick: () => void): HTMLButtonElement | null {
  if (document.getElementById(BUTTON_ID)) {
    return document.getElementById(BUTTON_ID) as HTMLButtonElement;
  }

  const controls = document.querySelector('.ytp-right-controls');
  if (!controls) return null;

  const button = document.createElement('button');
  button.id = BUTTON_ID;
  button.className = 'ytp-button';
  button.title = 'YouTube Subtitle Downloader';
  button.innerHTML = SUBTITLE_SVG;
  button.addEventListener('click', onClick);

  controls.prepend(button);
  return button;
}

export function removePlayerButton(): void {
  document.getElementById(BUTTON_ID)?.remove();
}
```

**Step 2: Commit**

```bash
git add src/content/utils/dom-inject.ts
git commit -m "feat: DOM injection utility for player button"
```

---

### Task 5: Shadow DOM Container + React Mount

**Files:**
- Modify: `src/content/index.tsx`
- Create: `src/content/App.tsx`
- Create: `src/content/styles/panel.css`

**Step 1: Create panel CSS**

Create `src/content/styles/panel.css`:
```css
:host {
  all: initial;
  font-family: 'Roboto', Arial, sans-serif;
}

.yt-tscr-panel {
  position: fixed;
  top: 0;
  right: 0;
  width: 400px;
  height: 100vh;
  background: #1a1a2e;
  color: #e0e0e0;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  box-shadow: -2px 0 10px rgba(0, 0, 0, 0.5);
  font-size: 14px;
  overflow: hidden;
}

.yt-tscr-panel.hidden {
  display: none;
}

.yt-tscr-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 1px solid #2a2a4a;
  min-height: 40px;
}

.yt-tscr-header-title {
  font-weight: 600;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.yt-tscr-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.yt-tscr-header-actions button {
  background: none;
  border: none;
  color: #e0e0e0;
  cursor: pointer;
  padding: 4px;
  font-size: 16px;
}

.yt-tscr-tabs {
  display: flex;
  padding: 0 14px;
  border-bottom: 1px solid #2a2a4a;
}

.yt-tscr-tab {
  padding: 8px 12px;
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  color: #999;
  cursor: pointer;
  font-size: 13px;
}

.yt-tscr-tab.active {
  color: #e0e0e0;
  border-bottom-color: #00bcd4;
}

.yt-tscr-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 10px 14px;
  border-bottom: 1px solid #2a2a4a;
  justify-content: center;
}

.yt-tscr-toolbar button {
  background: none;
  border: none;
  color: #00bcd4;
  cursor: pointer;
  padding: 6px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: 10px;
  min-width: 50px;
}

.yt-tscr-toolbar button:hover {
  color: #4dd0e1;
}

.yt-tscr-toolbar button.active {
  color: #ff9800;
}

.yt-tscr-toolbar button svg {
  width: 20px;
  height: 20px;
}

.yt-tscr-subtitle-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}

.yt-tscr-subtitle-block {
  padding: 10px 14px;
  cursor: pointer;
  display: flex;
  gap: 10px;
  align-items: flex-start;
  transition: background 0.15s;
}

.yt-tscr-subtitle-block:hover {
  background: rgba(255, 255, 255, 0.05);
}

.yt-tscr-subtitle-block.active {
  background: rgba(0, 188, 212, 0.1);
}

.yt-tscr-subtitle-block.active .yt-tscr-subtitle-text {
  font-weight: 700;
}

.yt-tscr-subtitle-icon {
  color: #00bcd4;
  flex-shrink: 0;
  margin-top: 2px;
}

.yt-tscr-subtitle-time {
  color: #00bcd4;
  font-weight: 600;
  font-size: 13px;
  min-width: 36px;
  flex-shrink: 0;
}

.yt-tscr-subtitle-text {
  line-height: 1.5;
}

.yt-tscr-no-subtitles {
  padding: 40px 20px;
  text-align: center;
  color: #666;
}

.yt-tscr-settings {
  padding: 14px;
  border-top: 1px solid #2a2a4a;
}

.yt-tscr-resize-handle {
  height: 6px;
  background: #2a2a4a;
  cursor: ns-resize;
  display: flex;
  align-items: center;
  justify-content: center;
}

.yt-tscr-resize-handle::after {
  content: '';
  width: 30px;
  height: 3px;
  background: #444;
  border-radius: 2px;
}
```

**Step 2: Create App.tsx**

Create `src/content/App.tsx`:
```tsx
import { useState, useEffect, useCallback } from 'react';

interface AppProps {
  onClose: () => void;
}

export default function App({ onClose }: AppProps) {
  return (
    <div className="yt-tscr-panel">
      <div className="yt-tscr-header">
        <div className="yt-tscr-header-title">
          <span>YouTube Subtitle Downloader</span>
        </div>
        <div className="yt-tscr-header-actions">
          <button onClick={onClose} title="Close">&times;</button>
        </div>
      </div>
      <div className="yt-tscr-no-subtitles">
        Loading subtitles...
      </div>
    </div>
  );
}
```

**Step 3: Update content script entry point**

Update `src/content/index.tsx`:
```tsx
import { createRoot } from 'react-dom/client';
import App from './App';
import { injectPlayerButton, removePlayerButton } from './utils/dom-inject';
import panelCss from './styles/panel.css?inline';

const CONTAINER_ID = 'yt-tscr-root';

let root: ReturnType<typeof createRoot> | null = null;
let isVisible = false;

function getOrCreateContainer(): HTMLElement {
  let container = document.getElementById(CONTAINER_ID);
  if (container) return container;

  container = document.createElement('div');
  container.id = CONTAINER_ID;

  const shadow = container.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = panelCss;
  shadow.appendChild(style);

  const mountPoint = document.createElement('div');
  shadow.appendChild(mountPoint);

  document.body.appendChild(container);

  root = createRoot(mountPoint);
  return container;
}

function togglePanel() {
  const container = getOrCreateContainer();
  isVisible = !isVisible;

  if (isVisible) {
    container.style.display = 'block';
    root?.render(<App onClose={() => togglePanel()} />);
  } else {
    container.style.display = 'none';
  }
}

function init() {
  const tryInject = () => {
    const button = injectPlayerButton(togglePanel);
    if (!button) {
      setTimeout(tryInject, 1000);
    }
  };
  tryInject();
}

// Handle SPA navigation
document.addEventListener('yt-navigate-finish', () => {
  if (window.location.pathname === '/watch') {
    removePlayerButton();
    isVisible = false;
    const container = document.getElementById(CONTAINER_ID);
    if (container) container.style.display = 'none';
    init();
  }
});

init();
```

**Step 4: Build and verify**

```bash
npm run build
```

Expected: Builds successfully. `dist/` contains `content.js` with React bundled.

**Step 5: Manual test — load extension in Chrome**

1. Go to `chrome://extensions/`
2. Enable Developer mode
3. Click "Load unpacked" → select `dist/` directory
4. Open any YouTube video
5. Verify: subtitle button appears in player controls
6. Click button → panel appears on the right
7. Click close → panel hides

**Step 6: Commit**

```bash
git add src/content/ manifest.json
git commit -m "feat: Shadow DOM container with React mount and player button injection"
```

---

### Task 6: Panel Components — Header, Tabs, Toolbar

**Files:**
- Create: `src/content/components/Header.tsx`
- Create: `src/content/components/Toolbar.tsx`
- Create: `src/content/components/icons.tsx`
- Modify: `src/content/App.tsx`

**Step 1: Create icon components**

Create `src/content/components/icons.tsx` with SVG icons for all toolbar buttons:
- TranslateIcon, DisplayIcon, TimeIcon, ShortenIcon, ExtendIcon
- AutoscrollIcon, FormatIcon, DownloadIcon, CopyIcon, SettingsIcon
- SpeechBubbleIcon, CloseIcon

Each icon is a small functional component returning an `<svg>` element matching the reference UI style (24x24, currentColor fill).

**Step 2: Create Header component**

Create `src/content/components/Header.tsx`:
```tsx
import { CloseIcon } from './icons';
import type { CaptionTrack } from '../utils/youtube-api';

interface HeaderProps {
  tracks: CaptionTrack[];
  selectedTrackIndex: number;
  onSelectTrack: (index: number) => void;
  onClose: () => void;
}

export default function Header({ tracks, selectedTrackIndex, onSelectTrack, onClose }: HeaderProps) {
  return (
    <>
      <div className="yt-tscr-header">
        <div className="yt-tscr-header-title">
          <span>YouTube Subtitle Downloader</span>
        </div>
        <div className="yt-tscr-header-actions">
          <button onClick={onClose} title="Close"><CloseIcon /></button>
        </div>
      </div>
      {tracks.length > 0 && (
        <div className="yt-tscr-tabs">
          {tracks.map((track, i) => (
            <button
              key={track.languageCode}
              className={`yt-tscr-tab ${i === selectedTrackIndex ? 'active' : ''}`}
              onClick={() => onSelectTrack(i)}
            >
              {i === 0 ? 'Original' : track.name}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
```

**Step 3: Create Toolbar component**

Create `src/content/components/Toolbar.tsx`:
```tsx
import {
  TranslateIcon, DisplayIcon, TimeIcon, ShortenIcon, ExtendIcon,
  AutoscrollIcon, FormatIcon, DownloadIcon, CopyIcon, SettingsIcon,
} from './icons';

export type ExportFormat = 'txt' | 'srt' | 'vtt';

interface ToolbarProps {
  showTimestamps: boolean;
  autoscroll: boolean;
  format: ExportFormat;
  onToggleTimestamps: () => void;
  onToggleAutoscroll: () => void;
  onCycleFormat: () => void;
  onDownload: () => void;
  onCopy: () => void;
  onTranslate: () => void;
  onToggleDisplay: () => void;
  onShorten: () => void;
  onExtend: () => void;
  onOpenSettings: () => void;
}

export default function Toolbar(props: ToolbarProps) {
  return (
    <div className="yt-tscr-toolbar">
      <button onClick={props.onTranslate} title="Translate"><TranslateIcon /><span>Translate</span></button>
      <button onClick={props.onToggleDisplay} title="Display"><DisplayIcon /><span>Display</span></button>
      <button onClick={props.onToggleTimestamps} className={props.showTimestamps ? 'active' : ''} title="Time"><TimeIcon /><span>Time</span></button>
      <button onClick={props.onShorten} title="Shorten"><ShortenIcon /><span>Shorten</span></button>
      <button onClick={props.onExtend} title="Extend"><ExtendIcon /><span>Extend</span></button>
      <button onClick={props.onToggleAutoscroll} className={props.autoscroll ? 'active' : ''} title="Autoscroll"><AutoscrollIcon /><span>Autoscroll</span></button>
      <button onClick={props.onCycleFormat} title="Format"><FormatIcon /><span>{props.format.toUpperCase()}</span></button>
      <button onClick={props.onDownload} title="Download"><DownloadIcon /><span>Download</span></button>
      <button onClick={props.onCopy} title="Copy"><CopyIcon /><span>Copy</span></button>
      <button onClick={props.onOpenSettings} title="Settings"><SettingsIcon /><span>Settings</span></button>
    </div>
  );
}
```

**Step 4: Update App.tsx to use new components**

Wire Header and Toolbar into App.tsx with state management for all toolbar actions.

**Step 5: Build and manual test**

```bash
npm run build
```

Reload extension in Chrome. Verify toolbar buttons render with icons, tabs show available tracks.

**Step 6: Commit**

```bash
git add src/content/components/ src/content/App.tsx
git commit -m "feat: Header with language tabs and Toolbar with icon buttons"
```

---

### Task 7: Subtitle List + Video Sync Hook

**Files:**
- Create: `src/content/components/SubtitleList.tsx`
- Create: `src/content/components/SubtitleBlock.tsx`
- Create: `src/content/hooks/useVideoSync.ts`
- Create: `src/content/hooks/useSubtitles.ts`

**Step 1: Create useVideoSync hook**

Create `src/content/hooks/useVideoSync.ts`:
```ts
import { useState, useEffect, useCallback, useRef } from 'react';

export function useVideoSync() {
  const [currentTime, setCurrentTime] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = document.querySelector('video');
    if (!video) return;
    videoRef.current = video;

    const onTimeUpdate = () => setCurrentTime(video.currentTime);
    video.addEventListener('timeupdate', onTimeUpdate);
    return () => video.removeEventListener('timeupdate', onTimeUpdate);
  }, []);

  const seekTo = useCallback((time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time;
    }
  }, []);

  return { currentTime, seekTo };
}
```

**Step 2: Create useSubtitles hook**

Create `src/content/hooks/useSubtitles.ts`:
```ts
import { useState, useEffect } from 'react';
import {
  getPlayerResponseFromPage,
  extractCaptionTracks,
  extractTranslationLanguages,
  fetchSubtitleSegments,
  type CaptionTrack,
  type TranslationLanguage,
  type SubtitleSegment,
} from '../utils/youtube-api';

export function useSubtitles() {
  const [tracks, setTracks] = useState<CaptionTrack[]>([]);
  const [translationLanguages, setTranslationLanguages] = useState<TranslationLanguage[]>([]);
  const [segments, setSegments] = useState<SubtitleSegment[]>([]);
  const [selectedTrackIndex, setSelectedTrackIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const playerResponse = getPlayerResponseFromPage();
    if (!playerResponse) {
      setError('Could not extract subtitle data');
      setLoading(false);
      return;
    }
    const captionTracks = extractCaptionTracks(playerResponse);
    const transLangs = extractTranslationLanguages(playerResponse);
    setTracks(captionTracks);
    setTranslationLanguages(transLangs);
    if (captionTracks.length === 0) {
      setError('Subtitles unavailable for this video');
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tracks.length === 0) return;
    const track = tracks[selectedTrackIndex];
    if (!track) return;

    setLoading(true);
    setError(null);
    fetchSubtitleSegments(track.baseUrl)
      .then(setSegments)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [tracks, selectedTrackIndex]);

  return {
    tracks,
    translationLanguages,
    segments,
    selectedTrackIndex,
    setSelectedTrackIndex,
    loading,
    error,
  };
}
```

**Step 3: Create SubtitleBlock component**

Create `src/content/components/SubtitleBlock.tsx`:
```tsx
import { forwardRef } from 'react';
import { SpeechBubbleIcon } from './icons';

interface SubtitleBlockProps {
  time: string;
  text: string;
  isActive: boolean;
  showTimestamp: boolean;
  onClick: () => void;
}

const SubtitleBlock = forwardRef<HTMLDivElement, SubtitleBlockProps>(
  ({ time, text, isActive, showTimestamp, onClick }, ref) => {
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
  },
);

export default SubtitleBlock;
```

**Step 4: Create SubtitleList component**

Create `src/content/components/SubtitleList.tsx`:
```tsx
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

function formatShortTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function findActiveIndex(segments: SubtitleSegment[], currentTime: number): number {
  for (let i = segments.length - 1; i >= 0; i--) {
    if (currentTime >= segments[i].start) return i;
  }
  return -1;
}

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
```

**Step 5: Build and manual test**

```bash
npm run build
```

Reload extension. Open YouTube video with subtitles. Verify:
- Subtitle list renders with correct text
- Active line highlights as video plays
- Click on line jumps video to that timestamp
- Autoscroll follows playback

**Step 6: Commit**

```bash
git add src/content/components/ src/content/hooks/
git commit -m "feat: subtitle list with video sync, autoscroll, and seek-on-click"
```

---

### Task 8: Wire Up App — Full Integration

**Files:**
- Modify: `src/content/App.tsx`

**Step 1: Integrate all components and hooks**

Update `src/content/App.tsx` to:
- Use `useSubtitles()` hook for data
- Use `useVideoSync()` hook for playback sync
- Render Header, Toolbar, SubtitleList
- Implement toolbar actions: download (send message to background), copy to clipboard, cycle format, toggle timestamps, toggle autoscroll
- Handle loading and error states
- Translate action: show dropdown with `translationLanguages`, fetch with `tlang`

**Step 2: Build and full manual test**

```bash
npm run build
```

Test all features end-to-end on a YouTube video.

**Step 3: Commit**

```bash
git add src/content/App.tsx
git commit -m "feat: full App integration with all toolbar actions"
```

---

### Task 9: Background Service Worker — Downloads

**Files:**
- Modify: `src/background/service-worker.ts`

**Step 1: Implement download handler**

Update `src/background/service-worker.ts`:
```ts
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'download') {
    const { content, filename, mimeType } = message;
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);

    chrome.downloads.download({
      url,
      filename,
      saveAs: true,
    }, (downloadId) => {
      URL.revokeObjectURL(url);
      sendResponse({ success: true, downloadId });
    });

    return true; // async response
  }
});
```

**Step 2: Add download trigger in App**

In App.tsx download handler, send message to background:
```ts
chrome.runtime.sendMessage({
  type: 'download',
  content: formattedContent,
  filename: `subtitles_${videoId}.${format}`,
  mimeType: format === 'txt' ? 'text/plain' : 'text/plain',
});
```

**Step 3: Build, test download**

```bash
npm run build
```

Test: click Download in toolbar → file save dialog appears with correct content.

**Step 4: Commit**

```bash
git add src/background/service-worker.ts src/content/App.tsx
git commit -m "feat: background service worker for file downloads"
```

---

### Task 10: Translation Support

**Files:**
- Create: `src/content/hooks/useTranslation.ts`
- Create: `src/content/components/TranslateDropdown.tsx`
- Modify: `src/content/App.tsx`

**Step 1: Create useTranslation hook**

Create `src/content/hooks/useTranslation.ts`:
```ts
import { useState, useCallback } from 'react';
import { fetchSubtitleSegments, type SubtitleSegment, type TranslationLanguage } from '../utils/youtube-api';

export function useTranslation(baseUrl: string, translationLanguages: TranslationLanguage[]) {
  const [translatedSegments, setTranslatedSegments] = useState<SubtitleSegment[] | null>(null);
  const [targetLang, setTargetLang] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const translate = useCallback(async (langCode: string) => {
    setLoading(true);
    setTargetLang(langCode);
    try {
      const segments = await fetchSubtitleSegments(baseUrl, langCode);
      setTranslatedSegments(segments);
    } catch {
      setTranslatedSegments(null);
    } finally {
      setLoading(false);
    }
  }, [baseUrl]);

  const clearTranslation = useCallback(() => {
    setTranslatedSegments(null);
    setTargetLang(null);
  }, []);

  return { translatedSegments, targetLang, loading, translate, clearTranslation };
}
```

**Step 2: Create TranslateDropdown**

Create `src/content/components/TranslateDropdown.tsx` — dropdown listing all available translation languages. On select, calls `translate(langCode)`.

**Step 3: Wire into App.tsx**

Add translate button → dropdown toggle → fetch translated segments → display in subtitle list.

**Step 4: Build and test**

```bash
npm run build
```

Test: click Translate → select language → subtitles change to translated version.

**Step 5: Commit**

```bash
git add src/content/hooks/useTranslation.ts src/content/components/TranslateDropdown.tsx src/content/App.tsx
git commit -m "feat: translation support via YouTube's built-in translation API"
```

---

### Task 11: Shorten/Extend + Display Mode

**Files:**
- Create: `src/content/utils/segment-transform.ts`
- Create: `src/content/utils/__tests__/segment-transform.test.ts`

**Step 1: Write failing tests**

Create `src/content/utils/__tests__/segment-transform.test.ts`:
```ts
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
});

describe('extendSegments', () => {
  it('merges adjacent segments into longer blocks', () => {
    const result = extendSegments(segments, 2);
    expect(result.length).toBeLessThan(segments.length);
    expect(result[0].text).toBe('Hello world');
  });
});
```

**Step 2: Run test to verify it fails**

```bash
npx vitest run src/content/utils/__tests__/segment-transform.test.ts
```

**Step 3: Implement**

Create `src/content/utils/segment-transform.ts`:
```ts
import type { SubtitleSegment } from './youtube-api';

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
```

**Step 4: Run tests**

```bash
npx vitest run src/content/utils/__tests__/segment-transform.test.ts
```

Expected: PASS.

**Step 5: Wire Shorten/Extend/Display into App**

In App.tsx add state for display mode (original only / translated / both) and segment transforms.

**Step 6: Commit**

```bash
git add src/content/utils/segment-transform.ts src/content/utils/__tests__/ src/content/App.tsx
git commit -m "feat: shorten/extend segment transforms and display mode toggle"
```

---

### Task 12: Settings + Storage Persistence

**Files:**
- Create: `src/content/components/Settings.tsx`
- Create: `src/content/hooks/useSettings.ts`

**Step 1: Create useSettings hook**

Create `src/content/hooks/useSettings.ts`:
```ts
import { useState, useEffect, useCallback } from 'react';
import type { ExportFormat } from '../components/Toolbar';

export interface UserSettings {
  format: ExportFormat;
  showTimestamps: boolean;
  autoscroll: boolean;
  panelOpen: boolean;
}

const DEFAULT_SETTINGS: UserSettings = {
  format: 'txt',
  showTimestamps: true,
  autoscroll: true,
  panelOpen: false,
};

export function useSettings() {
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    chrome.storage.local.get('yt_tscr_settings', (result) => {
      if (result.yt_tscr_settings) {
        setSettings({ ...DEFAULT_SETTINGS, ...result.yt_tscr_settings });
      }
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      chrome.storage.local.set({ yt_tscr_settings: next });
      return next;
    });
  }, []);

  return { settings, updateSettings };
}
```

**Step 2: Create Settings component**

Create `src/content/components/Settings.tsx` — panel with toggles for default format, timestamps, autoscroll. Uses `useSettings` hook.

**Step 3: Wire settings into App**

Replace local state in App.tsx with `useSettings()`. Settings panel toggled by Settings toolbar button.

**Step 4: Build and test persistence**

```bash
npm run build
```

Test: change format → close panel → reopen → format preserved.

**Step 5: Commit**

```bash
git add src/content/hooks/useSettings.ts src/content/components/Settings.tsx src/content/App.tsx
git commit -m "feat: settings panel with chrome.storage.local persistence"
```

---

### Task 13: Polish + Icons + Final Testing

**Files:**
- Create: `public/icons/icon16.png`, `icon48.png`, `icon128.png`
- Modify: `src/content/styles/panel.css`
- Modify: `manifest.json`

**Step 1: Create extension icons**

Generate simple subtitle-themed icons at 16x16, 48x48, 128x128 px. Place in `public/icons/`.

**Step 2: Update Vite config for static assets**

Ensure `manifest.json` and `public/icons/` are copied to `dist/` on build. Add `vite-plugin-static-copy` or use Vite's `publicDir`.

**Step 3: CSS polish**

Refine panel.css: scrollbar styling, transition animations, responsive width adjustments.

**Step 4: Full end-to-end testing**

Test on multiple YouTube videos:
- Video with manual subtitles
- Video with auto-generated subtitles
- Video with multiple language tracks
- Video with no subtitles (error state)
- SPA navigation between videos
- Download in all 3 formats
- Copy to clipboard
- Translation
- Shorten/Extend
- Settings persistence

**Step 5: Commit**

```bash
git add -A
git commit -m "feat: extension icons, CSS polish, final testing"
```

---

### Task 14: Version bump + README

**Files:**
- Modify: `manifest.json` — set version to `1.0.0`
- Modify: `package.json` — set version to `1.0.0`

**Step 1: Bump version**

Update both `manifest.json` and `package.json` version to `1.0.0`.

**Step 2: Commit**

```bash
git add manifest.json package.json
git commit -m "chore: bump version to 1.0.0"
```
