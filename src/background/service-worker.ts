import {
  extractCaptionTracks,
  extractTranslationLanguages,
} from '../content/utils/youtube-api';

// Cache intercepted timedtext URLs per tab
const timedtextCache = new Map<number, string>();

// Track last known video ID per tab to avoid duplicate VIDEO_CHANGED notifications
const lastVideoIdPerTab = new Map<number, string>();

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
    try {
      const resp = player.getPlayerResponse();
      if (resp?.captions) return resp.captions;
    } catch {}
  }
  return null;
}

// Ensure content script is injected in the tab
async function ensureContentScript(tabId: number) {
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'PING' });
  } catch {
    // Content script not available, inject it
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content.js'],
      });
    } catch {}
  }
}

async function handleGetSubtitleData() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  const tabId = tab?.id;
  if (!tabId) return { tracks: [], translationLanguages: [], timedtextUrl: null, videoId: null, videoTitle: null };

  // Extract videoId and title from tab
  let videoId: string | null = null;
  try {
    if (tab.url) videoId = new URL(tab.url).searchParams.get('v');
  } catch {}
  const videoTitle = (tab.title || '').replace(/ - YouTube$/, '').trim() || null;

  // Ensure content script is available for subsequent FETCH_SUBTITLES
  await ensureContentScript(tabId);

  const cachedUrl = timedtextCache.get(tabId) || null;

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN' as any,
      func: extractCaptionsInMainWorld,
    });
    const captions = results?.[0]?.result;
    if (!captions) return { tracks: [], translationLanguages: [], timedtextUrl: cachedUrl, videoId, videoTitle };

    // Wrap captions into playerResponse-like shape for reuse of extract functions
    const playerResponse = { captions };
    return {
      tracks: extractCaptionTracks(playerResponse),
      translationLanguages: extractTranslationLanguages(playerResponse),
      timedtextUrl: cachedUrl,
      videoId,
      videoTitle,
    };
  } catch {
    return { tracks: [], translationLanguages: [], timedtextUrl: cachedUrl, videoId, videoTitle };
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

// Intercept timedtext requests to capture subtitle URLs.
// Track last notified URL per tab to prevent infinite loop:
// webRequest intercept → TIMEDTEXT_URL → fetchSubtitles → webRequest intercept → ...
const lastNotifiedTimedtextUrl = new Map<number, string>();

chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (details.tabId < 0) return;
    try {
      // Cache the URL for this tab
      timedtextCache.set(details.tabId, details.url);

      // Deduplicate: only notify panel once per unique base URL (ignore fmt differences)
      const url = new URL(details.url);
      const dedupeKey = url.searchParams.get('v') + ':' + url.searchParams.get('lang');
      if (lastNotifiedTimedtextUrl.get(details.tabId) === dedupeKey) return;
      lastNotifiedTimedtextUrl.set(details.tabId, dedupeKey);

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

// Notify panel on video change (SPA navigation via URL change or hard page reload)
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (
    (changeInfo.url || changeInfo.status === 'complete') &&
    tab.url?.includes('youtube.com/watch')
  ) {
    const videoId = new URL(tab.url).searchParams.get('v') || undefined;

    // Skip if video hasn't actually changed (avoid duplicate notifications)
    if (videoId && lastVideoIdPerTab.get(tabId) === videoId) return;
    if (videoId) lastVideoIdPerTab.set(tabId, videoId);

    // Clear cached timedtext URL (new URL will be intercepted)
    timedtextCache.delete(tabId);
    lastNotifiedTimedtextUrl.delete(tabId);

    chrome.runtime.sendMessage({
      type: 'VIDEO_CHANGED',
      videoId,
    }).catch(() => {});
  }
});

// Clean up caches when tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  timedtextCache.delete(tabId);
  lastVideoIdPerTab.delete(tabId);
  lastNotifiedTimedtextUrl.delete(tabId);
});

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

chrome.runtime.onInstalled.addListener(() => {
  console.log('YouTube Subtitle Downloader installed');
});
