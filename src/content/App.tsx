import { useState, useCallback, useMemo, useEffect } from 'react';
import { useSubtitles } from './hooks/useSubtitles';
import { useTranslation } from './hooks/useTranslation';
import { useVideoSync } from './hooks/useVideoSync';
import { useSettings } from './hooks/useSettings';
import Header, { type PanelView } from './components/Header';
import Toolbar, { type ExportFormat } from './components/Toolbar';
import TranslateDropdown from './components/TranslateDropdown';
import Settings from './components/Settings';
import SubtitleList from './components/SubtitleList';
import AiChat from './components/AiChat';
import { formatTXT, formatSRT, formatVTT } from './utils/formatters';
import { shortenSegments, extendSegments } from './utils/segment-transform';

interface AppProps {
  onClose: () => void;
}

const FORMAT_CYCLE: ExportFormat[] = ['txt', 'srt', 'vtt'];

export default function App({ onClose }: AppProps) {
  const { settings, updateSettings, loaded } = useSettings();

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

  // Base segments: translated if available, otherwise original
  const baseSegments = useMemo(
    () => translatedSegments ?? segments,
    [translatedSegments, segments],
  );

  // Display segments after shorten/extend transforms
  const [displaySegments, setDisplaySegments] = useState(baseSegments);
  // Whether showing original (false) or translated (true) segments
  const [showTranslated, setShowTranslated] = useState(false);
  // Active panel view
  const [activeView, setActiveView] = useState<PanelView>('subtitles');

  // Reset display segments when base changes
  useEffect(() => {
    setDisplaySegments(baseSegments);
  }, [baseSegments]);

  // Clear translation state when video changes (tracks reset to empty)
  useEffect(() => {
    if (tracks.length === 0) {
      clearTranslation();
      setShowTranslated(false);
    }
  }, [tracks, clearTranslation]);

  const { currentTime, seekTo } = useVideoSync();

  const [showSettings, setShowSettings] = useState(false);
  const [showTranslateDropdown, setShowTranslateDropdown] = useState(false);

  // Derive values from persisted settings
  const { showTimestamps, autoscroll, format } = settings;

  // Extract videoId from current URL
  const videoId = useMemo(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('v');
    } catch {
      return null;
    }
  }, [tracks]); // re-derive when tracks change (implies video change)

  // Get video title
  const videoTitle = useMemo(() => {
    try {
      return document.title.replace(' - YouTube', '').trim() || 'Unknown Video';
    } catch {
      return 'Unknown Video';
    }
  }, [tracks]);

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
  const onToggleTimestamps = useCallback(
    () => updateSettings({ showTimestamps: !settings.showTimestamps }),
    [updateSettings, settings.showTimestamps],
  );
  const onToggleAutoscroll = useCallback(
    () => updateSettings({ autoscroll: !settings.autoscroll }),
    [updateSettings, settings.autoscroll],
  );

  const onCycleFormat = useCallback(() => {
    const idx = FORMAT_CYCLE.indexOf(settings.format);
    updateSettings({ format: FORMAT_CYCLE[(idx + 1) % FORMAT_CYCLE.length] });
  }, [updateSettings, settings.format]);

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
    navigator.clipboard.writeText(content).catch(() => {
      // Fallback: use textarea trick
      const textarea = document.createElement('textarea');
      textarea.value = content;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    });
  }, [getFormattedContent]);

  const onTranslate = useCallback(() => setShowTranslateDropdown((v) => !v), []);

  // Toggle between original and translated segments
  const onToggleDisplay = useCallback(() => {
    setShowTranslated((prev) => {
      const next = !prev;
      if (next && translatedSegments) {
        setDisplaySegments(translatedSegments);
      } else {
        setDisplaySegments(segments);
      }
      return next;
    });
  }, [segments, translatedSegments]);

  // Split segments at sentence boundaries
  const onShorten = useCallback(() => {
    setDisplaySegments((prev) => shortenSegments(prev));
  }, []);

  // Merge adjacent segments into longer blocks
  const onExtend = useCallback(() => {
    setDisplaySegments((prev) => extendSegments(prev));
  }, []);
  const onOpenSettings = useCallback(() => setShowSettings((v) => !v), []);

  const hasSubtitles = segments.length > 0;

  // Render body content based on current state
  const renderSubtitlesBody = () => {
    if (loading || translating) {
      return <div className="yt-tscr-no-subtitles">Loading subtitles...</div>;
    }
    // Show segments if available, even if tracks extraction had an error
    if (displaySegments.length > 0) {
      return (
        <SubtitleList
          segments={displaySegments}
          currentTime={currentTime}
          showTimestamps={showTimestamps}
          autoscroll={autoscroll}
          onSeek={seekTo}
        />
      );
    }
    if (error) {
      return <div className="yt-tscr-no-subtitles">{error}</div>;
    }
    return <div className="yt-tscr-no-subtitles">Subtitles unavailable for this video</div>;
  };

  return (
    <div className="yt-tscr-panel">
      <Header
        tracks={tracks}
        selectedTrackIndex={selectedTrackIndex}
        onSelectTrack={setSelectedTrackIndex}
        onClose={onClose}
        activeView={activeView}
        onChangeView={setActiveView}
        hasSubtitles={hasSubtitles}
      />
      {activeView === 'subtitles' && (
        <>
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
          {showSettings && (
            <Settings
              settings={settings}
              onUpdate={updateSettings}
              onClose={() => setShowSettings(false)}
            />
          )}
          {renderSubtitlesBody()}
        </>
      )}
      {activeView === 'ai-chat' && (
        <AiChat
          videoId={videoId}
          segments={segments}
          videoTitle={videoTitle}
          language={settings.aiLanguage}
        />
      )}
    </div>
  );
}
