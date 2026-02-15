import { useState } from 'react';
import type { UserSettings } from '../hooks/useSettings';
import type { ExportFormat } from './Toolbar';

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
  const [showKey, setShowKey] = useState(false);

  return (
    <div className="yt-tscr-settings">
      <div className="yt-tscr-settings-header">
        <span>Settings</span>
        <button onClick={onClose}>&times;</button>
      </div>
      <div className="yt-tscr-settings-group">
        <label>Gemini API Key</label>
        <div className="yt-tscr-settings-apikey">
          <input
            type={showKey ? 'text' : 'password'}
            className="yt-tscr-settings-input"
            value={settings.geminiApiKey}
            onChange={(e) => onUpdate({ geminiApiKey: e.target.value })}
            placeholder="Enter your API key"
          />
          <button
            className="yt-tscr-settings-toggle-key"
            onClick={() => setShowKey((v) => !v)}
            title={showKey ? 'Hide key' : 'Show key'}
          >
            {showKey ? '🙈' : '👁'}
          </button>
        </div>
        <a
          className="yt-tscr-settings-link"
          href="https://aistudio.google.com/apikey"
          target="_blank"
          rel="noopener noreferrer"
        >
          Get a key from Google AI Studio
        </a>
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
