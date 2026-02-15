import { CloseIcon } from './icons';
import type { CaptionTrack } from '../utils/youtube-api';

export type PanelView = 'subtitles' | 'ai-chat';

interface HeaderProps {
  tracks: CaptionTrack[];
  selectedTrackIndex: number;
  onSelectTrack: (index: number) => void;
  onClose: () => void;
  activeView: PanelView;
  onChangeView: (view: PanelView) => void;
  hasSubtitles: boolean;
}

export default function Header({
  tracks,
  selectedTrackIndex,
  onSelectTrack,
  onClose,
  activeView,
  onChangeView,
  hasSubtitles,
}: HeaderProps) {
  return (
    <>
      <div className="yt-tscr-header">
        <div className="yt-tscr-header-title">
          <span>YouTube Subtitle Downloader</span>
        </div>
        <div className="yt-tscr-header-actions">
          <button onClick={onClose} title="Close"><CloseIcon /></button>
        </div>
      </div>
      <div className="yt-tscr-view-tabs">
        <button
          className={`yt-tscr-view-tab ${activeView === 'subtitles' ? 'active' : ''}`}
          onClick={() => onChangeView('subtitles')}
        >
          Subtitles
        </button>
        <button
          className={`yt-tscr-view-tab ${activeView === 'ai-chat' ? 'active' : ''}`}
          onClick={() => onChangeView('ai-chat')}
          disabled={!hasSubtitles}
          title={!hasSubtitles ? 'Load subtitles first' : 'AI Chat'}
        >
          AI Chat
        </button>
      </div>
      {activeView === 'subtitles' && tracks.length > 0 && (
        <div className="yt-tscr-tabs">
          {tracks.map((track, i) => (
            <button
              key={track.languageCode}
              className={`yt-tscr-tab ${i === selectedTrackIndex ? 'active' : ''}`}
              onClick={() => onSelectTrack(i)}
            >
              {i === 0 ? 'Original' : track.name}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
