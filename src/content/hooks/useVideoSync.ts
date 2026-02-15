import { useState, useEffect, useCallback } from 'react';

// Hook to sync component state with YouTube video playback via messaging
export function useVideoSync() {
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    const listener = (message: any) => {
      if (message.type === 'TIME_UPDATE') {
        setCurrentTime(message.currentTime);
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, []);

  const seekTo = useCallback((time: number) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs[0]?.id;
      if (tabId) {
        chrome.tabs.sendMessage(tabId, { type: 'SEEK_TO', time });
      }
    });
  }, []);

  return { currentTime, seekTo };
}
