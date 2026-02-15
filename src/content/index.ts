import { injectPlayerButton, removePlayerButton } from './utils/dom-inject';

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'SEEK_TO') {
    const video = document.querySelector('video');
    if (video) video.currentTime = message.time;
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
