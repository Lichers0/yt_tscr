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

// Enable side panel for YouTube tabs
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

chrome.runtime.onInstalled.addListener(() => {
  console.log('YouTube Subtitle Downloader installed');
});
