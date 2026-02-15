import {
  extractCaptionTracks,
  extractTranslationLanguages,
} from '../content/utils/youtube-api';

// Function executed in MAIN world to extract player response captions
function extractCaptionsInMainWorld() {
  const w = window as any;
  // Primary source: ytInitialPlayerResponse (set on page load)
  if (w.ytInitialPlayerResponse?.captions) {
    return w.ytInitialPlayerResponse.captions;
  }
  // Secondary: player element API (works after SPA navigation)
  const player = document.querySelector('#movie_player') as any;
  if (player?.getPlayerResponse) {
    const resp = player.getPlayerResponse();
    if (resp?.captions) return resp.captions;
  }
  return null;
}

async function handleGetSubtitleData() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tabId = tabs[0]?.id;
  if (!tabId) return { tracks: [], translationLanguages: [] };

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN' as any,
      func: extractCaptionsInMainWorld,
    });
    const captions = results?.[0]?.result;
    if (!captions) return { tracks: [], translationLanguages: [] };

    // Wrap captions into playerResponse-like shape for reuse of extract functions
    const playerResponse = { captions };
    return {
      tracks: extractCaptionTracks(playerResponse),
      translationLanguages: extractTranslationLanguages(playerResponse),
    };
  } catch {
    return { tracks: [], translationLanguages: [] };
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'OPEN_SIDE_PANEL') {
    if (sender.tab?.id) {
      chrome.sidePanel.open({ tabId: sender.tab.id });
    }
    return;
  }

  if (message.type === 'GET_SUBTITLE_DATA') {
    handleGetSubtitleData().then(sendResponse);
    return true; // async response
  }

  if (message.type === 'download') {
    const { content, filename, mimeType } = message;
    const dataUrl = 'data:' + (mimeType || 'text/plain') + ';charset=utf-8,' + encodeURIComponent(content);

    chrome.downloads.download({
      url: dataUrl,
      filename,
      saveAs: true,
    }, (downloadId) => {
      sendResponse({ success: true, downloadId });
    });

    return true; // async response
  }
});

// Intercept timedtext requests to capture subtitle URLs
chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (details.tabId < 0) return;
    try {
      const url = new URL(details.url);
      const videoId = url.searchParams.get('v') || undefined;
      chrome.runtime.sendMessage({
        type: 'TIMEDTEXT_URL',
        url: details.url,
        videoId,
      }).catch(() => {});
    } catch {}
  },
  { urls: ['*://www.youtube.com/api/timedtext*'] },
);

// Notify panel on hard page reload
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (
    changeInfo.status === 'complete' &&
    tab.url?.includes('youtube.com/watch')
  ) {
    const videoId = new URL(tab.url).searchParams.get('v') || undefined;
    chrome.runtime.sendMessage({
      type: 'VIDEO_CHANGED',
      videoId,
    }).catch(() => {});
  }
});

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

chrome.runtime.onInstalled.addListener(() => {
  console.log('YouTube Subtitle Downloader installed');
});
