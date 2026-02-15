import { useState, useEffect } from 'react';
import {
  getPlayerResponseFromPage,
  extractCaptionTracks,
  extractTranslationLanguages,
  fetchSubtitleSegments,
  type CaptionTrack,
  type TranslationLanguage,
  type SubtitleSegment,
} from '../utils/youtube-api';

// Hook to load and manage subtitle tracks and segments
export function useSubtitles() {
  const [tracks, setTracks] = useState<CaptionTrack[]>([]);
  const [translationLanguages, setTranslationLanguages] = useState<TranslationLanguage[]>([]);
  const [segments, setSegments] = useState<SubtitleSegment[]>([]);
  const [selectedTrackIndex, setSelectedTrackIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const playerResponse = getPlayerResponseFromPage();
    if (!playerResponse) {
      setError('Could not extract subtitle data');
      setLoading(false);
      return;
    }
    const captionTracks = extractCaptionTracks(playerResponse);
    const transLangs = extractTranslationLanguages(playerResponse);
    setTracks(captionTracks);
    setTranslationLanguages(transLangs);
    if (captionTracks.length === 0) {
      setError('Subtitles unavailable for this video');
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tracks.length === 0) return;
    const track = tracks[selectedTrackIndex];
    if (!track) return;

    setLoading(true);
    setError(null);
    fetchSubtitleSegments(track.baseUrl)
      .then(setSegments)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [tracks, selectedTrackIndex]);

  return {
    tracks,
    translationLanguages,
    segments,
    selectedTrackIndex,
    setSelectedTrackIndex,
    loading,
    error,
  };
}
