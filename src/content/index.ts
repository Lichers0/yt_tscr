import { injectPlayerButton, removePlayerButton } from './utils/dom-inject';
import { fetchSubtitleSegments, fetchSubtitleSegmentsFromUrl } from './utils/youtube-api';

// Check if extension context is still valid
function isContextValid(): boolean {
  try {
    return !!chrome.runtime?.id;
  } catch {
    return false;
  }
}

// Safe wrapper for chrome.runtime.sendMessage
function safeSendMessage(message: any): void {
  if (!isContextValid()) return;
  chrome.runtime.sendMessage(message).catch(() => {});
}

// Idempotency guard: prevent double initialization on programmatic injection
const w = window as any;
if (!w.__yt_tscr_content_loaded) {
  w.__yt_tscr_content_loaded = true;

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!isContextValid()) return;
    if (message.type === 'PING') {
      sendResponse({ ok: true });
      return;
    }

    if (message.type === 'SEEK_TO') {
      const video = document.querySelector('video');
      if (video) video.currentTime = message.time;
      return;
    }

    if (message.type === 'FETCH_SUBTITLES') {
      const promise = message.url
        ? fetchSubtitleSegmentsFromUrl(message.url)
        : fetchSubtitleSegments(message.baseUrl, message.tlang);
      promise
        .then((segments) => sendResponse({ segments }))
        .catch((err) => sendResponse({ error: err.message }));
      return true; // async response
    }
  });

  // Send video time updates to side panel
  function startTimeSync() {
    const video = document.querySelector('video');
    if (!video) return;

    video.addEventListener('timeupdate', () => {
      safeSendMessage({
        type: 'TIME_UPDATE',
        currentTime: video.currentTime,
      });
    });
  }

  function init() {
    const tryInject = () => {
      const button = injectPlayerButton(() => {
        safeSendMessage({ type: 'OPEN_SIDE_PANEL' });
      });
      if (!button) {
        setTimeout(tryInject, 1000);
      } else {
        startTimeSync();
      }
    };
    tryInject();
  }

  // Handle SPA navigation
  document.addEventListener('yt-navigate-finish', () => {
    if (window.location.pathname === '/watch') {
      removePlayerButton();
      init();
      // Notify side panel about video change
      const videoId = new URLSearchParams(window.location.search).get('v') || undefined;
      safeSendMessage({ type: 'VIDEO_CHANGED', videoId });
    }
  });

  init();
}
