import { useState, useEffect } from 'react';
import {
  fetchSubtitleSegments,
  type CaptionTrack,
  type TranslationLanguage,
  type SubtitleSegment,
} from '../utils/youtube-api';

// Hook to load and manage subtitle tracks and segments via messaging
export function useSubtitles() {
  const [tracks, setTracks] = useState<CaptionTrack[]>([]);
  const [translationLanguages, setTranslationLanguages] = useState<TranslationLanguage[]>([]);
  const [segments, setSegments] = useState<SubtitleSegment[]>([]);
  const [selectedTrackIndex, setSelectedTrackIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Request subtitle data from content script
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs[0]?.id;
      if (!tabId) {
        setError('No active YouTube tab found');
        setLoading(false);
        return;
      }
      chrome.tabs.sendMessage(tabId, { type: 'GET_SUBTITLE_DATA' }, (response) => {
        if (chrome.runtime.lastError || !response) {
          setError('Could not extract subtitle data');
          setLoading(false);
          return;
        }
        const { tracks: captionTracks, translationLanguages: transLangs } = response;
        setTracks(captionTracks);
        setTranslationLanguages(transLangs);
        if (captionTracks.length === 0) {
          setError('Subtitles unavailable for this video');
          setLoading(false);
        }
      });
    });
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
