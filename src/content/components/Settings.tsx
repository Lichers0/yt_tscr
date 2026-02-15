import type { UserSettings } from '../hooks/useSettings';
import type { ExportFormat } from './Toolbar';

interface SettingsProps {
  settings: UserSettings;
  onUpdate: (patch: Partial<UserSettings>) => void;
  onClose: () => void;
}

export default function Settings({ settings, onUpdate, onClose }: SettingsProps) {
  const formats: ExportFormat[] = ['txt', 'srt', 'vtt'];

  return (
    <div className="yt-tscr-settings">
      <div className="yt-tscr-settings-header">
        <span>Settings</span>
        <button onClick={onClose}>&times;</button>
      </div>
      <div className="yt-tscr-settings-group">
        <label>Default Format</label>
        <div className="yt-tscr-settings-formats">
          {formats.map((f) => (
            <button
              key={f}
              className={settings.format === f ? 'active' : ''}
              onClick={() => onUpdate({ format: f })}
            >
              {f.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
      <div className="yt-tscr-settings-group">
        <label>
          <input
            type="checkbox"
            checked={settings.showTimestamps}
            onChange={(e) => onUpdate({ showTimestamps: e.target.checked })}
          />
          Show Timestamps
        </label>
      </div>
      <div className="yt-tscr-settings-group">
        <label>
          <input
            type="checkbox"
            checked={settings.autoscroll}
            onChange={(e) => onUpdate({ autoscroll: e.target.checked })}
          />
          Autoscroll
        </label>
      </div>
    </div>
  );
}
