import { useState, useCallback } from 'react';
import { useSubtitles } from './hooks/useSubtitles';
import { useTranslation } from './hooks/useTranslation';
import { useVideoSync } from './hooks/useVideoSync';
import Header from './components/Header';
import Toolbar, { type ExportFormat } from './components/Toolbar';
import TranslateDropdown from './components/TranslateDropdown';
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
    translationLanguages,
    selectedTrackIndex,
    setSelectedTrackIndex,
    loading,
    error,
  } = useSubtitles();

  const baseUrl = tracks[selectedTrackIndex]?.baseUrl ?? '';
  const {
    translatedSegments,
    targetLang,
    loading: translating,
    translate,
    clearTranslation,
  } = useTranslation(baseUrl, translationLanguages);

  // Use translated segments when available, otherwise original
  const displaySegments = translatedSegments ?? segments;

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
        return formatSRT(displaySegments);
      case 'vtt':
        return formatVTT(displaySegments);
      default:
        return formatTXT(displaySegments, { timestamps: showTimestamps });
    }
  }, [displaySegments, format, showTimestamps]);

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
    if (loading || translating) {
      return <div className="yt-tscr-no-subtitles">Loading subtitles...</div>;
    }
    if (error) {
      return <div className="yt-tscr-no-subtitles">{error}</div>;
    }
    if (displaySegments.length === 0) {
      return <div className="yt-tscr-no-subtitles">Subtitles unavailable for this video</div>;
    }
    return (
      <SubtitleList
        segments={displaySegments}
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
      {showTranslateDropdown && translationLanguages.length > 0 && (
        <TranslateDropdown
          languages={translationLanguages}
          currentLang={targetLang}
          onSelect={(langCode) => {
            translate(langCode);
            setShowTranslateDropdown(false);
          }}
          onClearTranslation={() => {
            clearTranslation();
            setShowTranslateDropdown(false);
          }}
        />
      )}
      {renderBody()}
    </div>
  );
}
