import { injectPlayerButton, removePlayerButton } from './utils/dom-inject';
import {
  getPlayerResponseFromPage,
  extractCaptionTracks,
  extractTranslationLanguages,
} from './utils/youtube-api';

// Extract subtitle data and send to side panel on request
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'GET_SUBTITLE_DATA') {
    const playerResponse = getPlayerResponseFromPage();
    if (!playerResponse) {
      sendResponse({ tracks: [], translationLanguages: [] });
      return;
    }
    const tracks = extractCaptionTracks(playerResponse);
    const translationLanguages = extractTranslationLanguages(playerResponse);
    sendResponse({ tracks, translationLanguages });
    return;
  }

  if (message.type === 'SEEK_TO') {
    const video = document.querySelector('video');
    if (video) video.currentTime = message.time;
    return;
  }
});

// Send video time updates to side panel
function startTimeSync() {
  const video = document.querySelector('video');
  if (!video) return;

  video.addEventListener('timeupdate', () => {
    chrome.runtime.sendMessage({
      type: 'TIME_UPDATE',
      currentTime: video.currentTime,
    }).catch(() => {}); // Ignore if side panel not open
  });
}

function init() {
  const tryInject = () => {
    const button = injectPlayerButton(() => {
      // Tell background to open side panel
      chrome.runtime.sendMessage({ type: 'OPEN_SIDE_PANEL' });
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
    chrome.runtime.sendMessage({ type: 'VIDEO_CHANGED', videoId }).catch(() => {});
  }
});

init();
