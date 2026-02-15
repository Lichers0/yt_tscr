// Open side panel when button clicked
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'OPEN_SIDE_PANEL') {
    if (sender.tab?.id) {
      chrome.sidePanel.open({ tabId: sender.tab.id });
    }
    return;
  }

  if (message.type === 'download') {
    const { content, filename, mimeType } = message;

    // Create a data URL from the content
    // Using data URL instead of Blob/URL.createObjectURL because
    // service workers in MV3 don't have access to URL.createObjectURL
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
      // Broadcast intercepted URL to side panel
      chrome.runtime.sendMessage({
        type: 'TIMEDTEXT_URL',
        url: details.url,
        videoId,
      }).catch(() => {}); // Side panel may not be open
    } catch {}
  },
  { urls: ['*://www.youtube.com/api/timedtext*'] },
);

// Notify panel on hard page reload (tabs.onUpdated fires for full navigations)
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

// Enable side panel for YouTube tabs
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

chrome.runtime.onInstalled.addListener(() => {
  console.log('YouTube Subtitle Downloader installed');
});
