import { useState, useCallback } from 'react';
import { fetchSubtitleSegments, type SubtitleSegment, type TranslationLanguage } from '../utils/youtube-api';

// Hook to manage subtitle translation state
export function useTranslation(baseUrl: string, translationLanguages: TranslationLanguage[]) {
  const [translatedSegments, setTranslatedSegments] = useState<SubtitleSegment[] | null>(null);
  const [targetLang, setTargetLang] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const translate = useCallback(async (langCode: string) => {
    setLoading(true);
    setTargetLang(langCode);
    try {
      const segments = await fetchSubtitleSegments(baseUrl, langCode);
      setTranslatedSegments(segments);
    } catch {
      setTranslatedSegments(null);
    } finally {
      setLoading(false);
    }
  }, [baseUrl]);

  const clearTranslation = useCallback(() => {
    setTranslatedSegments(null);
    setTargetLang(null);
  }, []);

  return { translatedSegments, targetLang, loading, translate, clearTranslation };
}
