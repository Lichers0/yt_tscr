import { useState, useEffect, useCallback } from 'react';

interface AppProps {
  onClose: () => void;
}

export default function App({ onClose }: AppProps) {
  return (
    <div className="yt-tscr-panel">
      <div className="yt-tscr-header">
        <div className="yt-tscr-header-title">
          <span>YouTube Subtitle Downloader</span>
        </div>
        <div className="yt-tscr-header-actions">
          <button onClick={onClose} title="Close">&times;</button>
        </div>
      </div>
      <div className="yt-tscr-no-subtitles">
        Loading subtitles...
      </div>
    </div>
  );
}
