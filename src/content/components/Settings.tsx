import type { UserSettings } from '../hooks/useSettings';
import type { ExportFormat } from './Toolbar';

// Key icon with external arrow
function GetKeyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
    </svg>
  );
}

interface SettingsProps {
  settings: UserSettings;
  onUpdate: (patch: Partial<UserSettings>) => void;
  onClose: () => void;
}

const AI_LANGUAGES = [
  'Russian',
  'English',
  'Spanish',
  'French',
  'German',
  'Chinese',
  'Japanese',
  'Korean',
  'Portuguese',
  'Italian',
];

export default function Settings({ settings, onUpdate, onClose }: SettingsProps) {
  const formats: ExportFormat[] = ['txt', 'srt', 'vtt'];
  return (
    <div className="yt-tscr-settings">
      <div className="yt-tscr-settings-header">
        <span>Settings</span>
        <button onClick={onClose}>&times;</button>
      </div>
      <div className="yt-tscr-settings-group">
        <label>AI Provider</label>
        <div className="yt-tscr-settings-formats">
          <button
            className={settings.aiProvider === 'gemini' ? 'active' : ''}
            onClick={() => onUpdate({ aiProvider: 'gemini' })}
          >
            Gemini
          </button>
          <button
            className={settings.aiProvider === 'openai' ? 'active' : ''}
            onClick={() => onUpdate({ aiProvider: 'openai' })}
          >
            OpenAI
          </button>
        </div>
      </div>
      <div className="yt-tscr-settings-group">
        <label>{settings.aiProvider === 'openai' ? 'OpenAI' : 'Gemini'} API Key</label>
        <div className="yt-tscr-settings-apikey">
          <input
            type="password"
            className="yt-tscr-settings-input"
            value={settings.aiProvider === 'openai' ? settings.openaiApiKey : settings.geminiApiKey}
            onChange={(e) =>
              onUpdate(
                settings.aiProvider === 'openai'
                  ? { openaiApiKey: e.target.value }
                  : { geminiApiKey: e.target.value },
              )
            }
            placeholder="Enter your API key"
          />
          <a
            className="yt-tscr-settings-link"
            href={
              settings.aiProvider === 'openai'
                ? 'https://platform.openai.com/api-keys'
                : 'https://aistudio.google.com/apikey'
            }
            target="_blank"
            rel="noopener noreferrer"
            title="Get API key"
          >
            <GetKeyIcon />
          </a>
        </div>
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
      <div className="yt-tscr-settings-group">
        <label>AI Response Language</label>
        <select
          className="yt-tscr-settings-select"
          value={settings.aiLanguage}
          onChange={(e) => onUpdate({ aiLanguage: e.target.value })}
        >
          {AI_LANGUAGES.map((lang) => (
            <option key={lang} value={lang}>{lang}</option>
          ))}
        </select>
      </div>
    </div>
  );
}
