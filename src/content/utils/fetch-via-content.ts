import type { SubtitleSegment } from './youtube-api';

/**
 * Fetch subtitles via content script (has page cookies).
 * Accepts either { baseUrl, tlang? } for track-based fetch
 * or { url } for a full timedtext URL.
 */
export function fetchSubtitlesViaContent(
  params: { baseUrl: string; tlang?: string } | { url: string },
): Promise<SubtitleSegment[]> {
  return new Promise((resolve, reject) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs[0]?.id;
      if (!tabId) {
        reject(new Error('No active YouTube tab'));
        return;
      }
      chrome.tabs.sendMessage(
        tabId,
        { type: 'FETCH_SUBTITLES', ...params },
        (response) => {
          if (chrome.runtime.lastError || !response) {
            reject(new Error('Failed to fetch subtitles'));
            return;
          }
          if (response.error) {
            reject(new Error(response.error));
            return;
          }
          resolve(response.segments);
        },
      );
    });
  });
}
