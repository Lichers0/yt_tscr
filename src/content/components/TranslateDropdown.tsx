import { useState } from 'react';
import type { TranslationLanguage } from '../utils/youtube-api';

interface TranslateDropdownProps {
  languages: TranslationLanguage[];
  currentLang: string | null;
  onSelect: (langCode: string) => void;
  onClearTranslation: () => void;
}

// Dropdown for selecting a translation language
export default function TranslateDropdown({
  languages, currentLang, onSelect, onClearTranslation,
}: TranslateDropdownProps) {
  const [filter, setFilter] = useState('');

  const filtered = languages.filter((lang) =>
    lang.name.toLowerCase().includes(filter.toLowerCase()),
  );

  return (
    <div className="yt-tscr-translate-dropdown">
      {currentLang && (
        <button className="yt-tscr-translate-original" onClick={onClearTranslation}>
          Show Original
        </button>
      )}
      <input
        className="yt-tscr-translate-search"
        type="text"
        placeholder="Search language..."
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      <div className="yt-tscr-translate-list">
        {filtered.map((lang) => (
          <button
            key={lang.code}
            className={`yt-tscr-translate-item ${lang.code === currentLang ? 'active' : ''}`}
            onClick={() => onSelect(lang.code)}
          >
            {lang.name}
          </button>
        ))}
      </div>
    </div>
  );
}
