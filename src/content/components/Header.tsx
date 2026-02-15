import { CloseIcon } from './icons';
import type { CaptionTrack } from '../utils/youtube-api';

interface HeaderProps {
  tracks: CaptionTrack[];
  selectedTrackIndex: number;
  onSelectTrack: (index: number) => void;
  onClose: () => void;
}

export default function Header({ tracks, selectedTrackIndex, onSelectTrack, onClose }: HeaderProps) {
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
      {tracks.length > 0 && (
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
