import { useState, useCallback } from 'react';
import type { SubtitleSegment, TranslationLanguage } from '../utils/youtube-api';
import { fetchSubtitlesViaContent } from '../utils/fetch-via-content';

// Hook to manage subtitle translation state
export function useTranslation(baseUrl: string, translationLanguages: TranslationLanguage[]) {
  const [translatedSegments, setTranslatedSegments] = useState<SubtitleSegment[] | null>(null);
  const [targetLang, setTargetLang] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const translate = useCallback(async (langCode: string) => {
    setLoading(true);
    setError(null);
    setTargetLang(langCode);
    try {
      const segments = await fetchSubtitlesViaContent({ baseUrl, tlang: langCode });
      setTranslatedSegments(segments);
    } catch (e) {
      setTranslatedSegments(null);
      setError(e instanceof Error ? e.message : 'Translation failed');
    } finally {
      setLoading(false);
    }
  }, [baseUrl]);

  const clearTranslation = useCallback(() => {
    setTranslatedSegments(null);
    setTargetLang(null);
  }, []);

  return { translatedSegments, targetLang, loading, error, translate, clearTranslation };
}
