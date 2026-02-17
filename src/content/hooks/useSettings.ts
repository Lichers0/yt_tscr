import { useState, useEffect, useCallback } from 'react';
import type { ExportFormat } from '../components/Toolbar';

export interface UserSettings {
  format: ExportFormat;
  showTimestamps: boolean;
  autoscroll: boolean;
  panelOpen: boolean;
  aiLanguage: string;
  geminiApiKey: string;
  aiProvider: 'gemini' | 'openai';
  openaiApiKey: string;
}

const DEFAULT_SETTINGS: UserSettings = {
  format: 'txt',
  showTimestamps: true,
  autoscroll: true,
  panelOpen: false,
  aiLanguage: 'Russian',
  geminiApiKey: '',
  aiProvider: 'gemini',
  openaiApiKey: '',
};

export function useSettings() {
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    chrome.storage.local.get('yt_tscr_settings', (result) => {
      if (result.yt_tscr_settings) {
        setSettings({ ...DEFAULT_SETTINGS, ...result.yt_tscr_settings });
      }
      setLoaded(true);
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      chrome.storage.local.set({ yt_tscr_settings: next });
      return next;
    });
  }, []);

  return { settings, updateSettings, loaded };
}
