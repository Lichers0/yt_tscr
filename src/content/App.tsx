import { useState, useCallback } from 'react';
import { useSubtitles } from './hooks/useSubtitles';
import { useVideoSync } from './hooks/useVideoSync';
import Header from './components/Header';
import Toolbar, { type ExportFormat } from './components/Toolbar';
import SubtitleList from './components/SubtitleList';
import { formatTXT, formatSRT, formatVTT } from './utils/formatters';

interface AppProps {
  onClose: () => void;
}

const FORMAT_CYCLE: ExportFormat[] = ['txt', 'srt', 'vtt'];

export default function App({ onClose }: AppProps) {
  const {
    tracks,
    segments,
    selectedTrackIndex,
    setSelectedTrackIndex,
    loading,
    error,
  } = useSubtitles();

  const { currentTime, seekTo } = useVideoSync();

  const [showTimestamps, setShowTimestamps] = useState(true);
  const [autoscroll, setAutoscroll] = useState(true);
  const [format, setFormat] = useState<ExportFormat>('txt');
  const [showSettings, setShowSettings] = useState(false);
  const [showTranslateDropdown, setShowTranslateDropdown] = useState(false);

  // Format current segments based on selected export format
  const getFormattedContent = useCallback(() => {
    switch (format) {
      case 'srt':
        return formatSRT(segments);
      case 'vtt':
        return formatVTT(segments);
      default:
        return formatTXT(segments, { timestamps: showTimestamps });
    }
  }, [segments, format, showTimestamps]);

  // Toolbar action handlers
  const onToggleTimestamps = useCallback(() => setShowTimestamps((v) => !v), []);
  const onToggleAutoscroll = useCallback(() => setAutoscroll((v) => !v), []);

  const onCycleFormat = useCallback(() => {
    setFormat((prev) => {
      const idx = FORMAT_CYCLE.indexOf(prev);
      return FORMAT_CYCLE[(idx + 1) % FORMAT_CYCLE.length];
    });
  }, []);

  const onDownload = useCallback(() => {
    const content = getFormattedContent();
    chrome.runtime.sendMessage({
      type: 'download',
      content,
      filename: `subtitles.${format}`,
      mimeType: 'text/plain',
    });
  }, [getFormattedContent, format]);

  const onCopy = useCallback(() => {
    const content = getFormattedContent();
    navigator.clipboard.writeText(content);
  }, [getFormattedContent]);

  // Placeholder handlers for future tasks
  const onTranslate = useCallback(() => setShowTranslateDropdown((v) => !v), []);
  const onToggleDisplay = useCallback(() => {}, []);
  const onShorten = useCallback(() => {}, []);
  const onExtend = useCallback(() => {}, []);
  const onOpenSettings = useCallback(() => setShowSettings((v) => !v), []);

  // Render body content based on current state
  const renderBody = () => {
    if (loading) {
      return <div className="yt-tscr-no-subtitles">Loading subtitles...</div>;
    }
    if (error) {
      return <div className="yt-tscr-no-subtitles">{error}</div>;
    }
    if (segments.length === 0) {
      return <div className="yt-tscr-no-subtitles">Subtitles unavailable for this video</div>;
    }
    return (
      <SubtitleList
        segments={segments}
        currentTime={currentTime}
        showTimestamps={showTimestamps}
        autoscroll={autoscroll}
        onSeek={seekTo}
      />
    );
  };

  return (
    <div className="yt-tscr-panel">
      <Header
        tracks={tracks}
        selectedTrackIndex={selectedTrackIndex}
        onSelectTrack={setSelectedTrackIndex}
        onClose={onClose}
      />
      <Toolbar
        showTimestamps={showTimestamps}
        autoscroll={autoscroll}
        format={format}
        onToggleTimestamps={onToggleTimestamps}
        onToggleAutoscroll={onToggleAutoscroll}
        onCycleFormat={onCycleFormat}
        onDownload={onDownload}
        onCopy={onCopy}
        onTranslate={onTranslate}
        onToggleDisplay={onToggleDisplay}
        onShorten={onShorten}
        onExtend={onExtend}
        onOpenSettings={onOpenSettings}
      />
      {renderBody()}
    </div>
  );
}
