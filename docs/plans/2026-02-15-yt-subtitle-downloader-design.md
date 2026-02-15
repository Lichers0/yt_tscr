# YouTube Subtitle Downloader — Browser Extension Design

## Overview

Chrome browser extension (Manifest V3) for downloading and viewing YouTube video subtitles. Reference: [YouTube Subtitle Downloader](https://chromewebstore.google.com/detail/youtube-subtitle-download/mjmghnkcbdmdbkolinkcbapglcinoahd).

## Tech Stack

- **Chrome Manifest V3**
- **React + TypeScript** — UI components
- **Vite** — bundling (content script + service worker)
- **Shadow DOM** — style isolation from YouTube

## Architecture

### Components

**Content Script** — injected on `youtube.com/watch*` pages:
- Injects button into YouTube player controls (`.ytp-right-controls`)
- Renders React sidebar panel inside Shadow DOM
- Interacts with YouTube player API for sync

**Background Service Worker** — minimal role:
- Handles file downloads via `chrome.downloads`
- Extension lifecycle management

**No popup** — all functionality via the player button and sidebar panel.

## Subtitle Extraction

### Primary: YouTube Internal API

On page load, extract `ytInitialPlayerResponse` from DOM `<script>` tag:
- `captions.playerCaptionsTracklistRenderer.captionTracks` — available tracks (language, URL, auto/manual)
- `translationLanguages` — available translation languages

Download track: request `https://www.youtube.com/api/timedtext` with language and format params.
Translation: append `&tlang=<language_code>` to the request.

### Fallback: XHR Interception

When `ytInitialPlayerResponse` is unavailable (SPA navigation):
- Listen to `yt-navigate-finish` event
- Re-extract from `ytplayer.config`
- Intercept XHR/fetch to `/api/timedtext`

## Export Formats

- **TXT** — plain text without timestamps
- **SRT** — sequence number, timecodes `HH:MM:SS,mmm --> HH:MM:SS,mmm`, text
- **VTT** — `WEBVTT` header, timecodes `HH:MM:SS.mmm --> HH:MM:SS.mmm`, text

Conversion from YouTube XML response (`<text start="..." dur="...">`) via `formatters.ts` utility module.

## UI Design

### Player Button

- Injected into `.ytp-right-controls`
- SVG subtitle icon styled to match native YouTube buttons
- Tooltip on hover
- Click toggles sidebar panel

### Sidebar Panel

Dark-themed panel, positioned right of the video, shifts recommendations block. Resizable via drag handle.

**Header:**
- Extension title with icon
- Language tabs: "Original" / "Language (auto-generated)"
- Close button (x)

**Toolbar (2 rows of icon buttons):**
- Row 1: Translate, Display (Original Only), Time, Shorten, Extend
- Row 2: Autoscroll, Format (TXT/SRT/VTT), Download, Copy, Settings

**Subtitle list:**
- Speech bubble icon per block
- Timestamp in teal/cyan color
- Active line highlighted (bold)
- Auto-scroll follows playback (smooth, centered)
- Click any block to jump to that moment in video

### Toolbar Features

- **Translate** — select target language from YouTube's translation languages
- **Display** — toggle between Original Only / translated view
- **Time** — show/hide timestamps
- **Shorten/Extend** — merge/split subtitle segments by duration (client-side)
- **Autoscroll** — toggle auto-scroll sync with video playback
- **Format** — switch between TXT/SRT/VTT for download
- **Download** — save subtitles as file in selected format
- **Copy** — copy subtitles to clipboard
- **Settings** — preferences panel (theme, defaults)

## Video Synchronization

- Subscribe to `timeupdate` event on `<video>` element
- Highlight current subtitle block based on `currentTime`
- Auto-scroll active block into view: `scrollIntoView({ behavior: 'smooth', block: 'center' })`
- Click on subtitle block sets `video.currentTime = timestamp`

## Data Persistence

`chrome.storage.local` for user preferences:
- Default export format
- Default language
- Autoscroll on/off
- Panel open/closed state
- Display mode

## SPA Navigation Handling

YouTube uses SPA navigation. On video change:
- Listen to `yt-navigate-finish` event
- Re-extract subtitle data for new video
- Reset panel state, re-sync with new player instance

## Error Handling

- No subtitles available — message in panel: "Subtitles unavailable for this video"
- Request failure — retry with fallback method (XHR interception)
- YouTube structure change — graceful degradation, console logging

## Project Structure

```
yt_tscr/
├── manifest.json
├── vite.config.ts
├── package.json
├── tsconfig.json
├── src/
│   ├── content/
│   │   ├── index.tsx              # Entry: button inject + Shadow DOM
│   │   ├── App.tsx                # Root React component
│   │   ├── components/
│   │   │   ├── Panel.tsx          # Sidebar panel container
│   │   │   ├── Header.tsx         # Title + language tabs + close
│   │   │   ├── Toolbar.tsx        # 2 rows of icon buttons
│   │   │   ├── SubtitleList.tsx   # Subtitle blocks list
│   │   │   ├── SubtitleBlock.tsx  # Single block (icon, time, text)
│   │   │   └── Settings.tsx       # Settings panel
│   │   ├── hooks/
│   │   │   ├── useSubtitles.ts    # Load and parse tracks
│   │   │   ├── useVideoSync.ts    # Player synchronization
│   │   │   └── useTranslation.ts  # Language switching / translation
│   │   ├── utils/
│   │   │   ├── youtube-api.ts     # Extract data from YouTube
│   │   │   ├── formatters.ts      # TXT/SRT/VTT converters
│   │   │   └── dom-inject.ts      # Inject button into player
│   │   └── styles/
│   │       └── panel.css          # Panel styles (inside Shadow DOM)
│   └── background/
│       └── service-worker.ts      # chrome.downloads handling
├── public/
│   └── icons/                     # Extension icons 16/48/128
└── docs/
    └── plans/
```
