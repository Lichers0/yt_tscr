import { useState, useEffect, useCallback, useRef } from 'react';
import {
  fetchSubtitleSegments,
  fetchSubtitleSegmentsFromUrl,
  type CaptionTrack,
  type TranslationLanguage,
  type SubtitleSegment,
} from '../utils/youtube-api';

const RETRY_DELAY_MS = 2000;

// Hook to load and manage subtitle tracks and segments via messaging
export function useSubtitles() {
  const [tracks, setTracks] = useState<CaptionTrack[]>([]);
  const [translationLanguages, setTranslationLanguages] = useState<TranslationLanguage[]>([]);
  const [segments, setSegments] = useState<SubtitleSegment[]>([]);
  const [selectedTrackIndex, setSelectedTrackIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const videoIdRef = useRef<string | undefined>();
  const retriedRef = useRef(false);

  // Request subtitle data from content script
  const requestSubtitleData = useCallback((retry = false) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs[0]?.id;
      if (!tabId) {
        setError('No active YouTube tab found');
        setLoading(false);
        return;
      }
      chrome.tabs.sendMessage(tabId, { type: 'GET_SUBTITLE_DATA' }, (response) => {
        if (chrome.runtime.lastError || !response) {
          if (!retry && !retriedRef.current) {
            // Retry once after delay — page may not be ready yet
            retriedRef.current = true;
            setTimeout(() => requestSubtitleData(true), RETRY_DELAY_MS);
            return;
          }
          setError('Could not extract subtitle data');
          setLoading(false);
          return;
        }
        const { tracks: captionTracks, translationLanguages: transLangs } = response;
        setTracks(captionTracks);
        setTranslationLanguages(transLangs);
        if (captionTracks.length === 0) {
          if (!retry && !retriedRef.current) {
            retriedRef.current = true;
            setTimeout(() => requestSubtitleData(true), RETRY_DELAY_MS);
            return;
          }
          setError('Subtitles unavailable for this video');
          setLoading(false);
        }
      });
    });
  }, []);

  // Reset state for a new video
  const resetForNewVideo = useCallback((videoId?: string) => {
    videoIdRef.current = videoId;
    retriedRef.current = false;
    setTracks([]);
    setSegments([]);
    setSelectedTrackIndex(0);
    setLoading(true);
    setError(null);
  }, []);

  // Manual reload
  const reload = useCallback(() => {
    resetForNewVideo(videoIdRef.current);
    requestSubtitleData();
  }, [resetForNewVideo, requestSubtitleData]);

  // Initial load
  useEffect(() => {
    requestSubtitleData();
  }, [requestSubtitleData]);

  // Listen for VIDEO_CHANGED and TIMEDTEXT_URL from service worker / content script
  useEffect(() => {
    const handler = (message: any) => {
      if (message.type === 'VIDEO_CHANGED') {
        resetForNewVideo(message.videoId);
        // Small delay to let new page content settle
        setTimeout(() => requestSubtitleData(), 500);
      }

      if (message.type === 'TIMEDTEXT_URL' && message.url) {
        // Intercepted a real timedtext URL — fetch subtitles directly
        setLoading(true);
        setError(null);
        fetchSubtitleSegmentsFromUrl(message.url)
          .then((segs) => {
            setSegments(segs);
            setLoading(false);
          })
          .catch(() => {
            // Timedtext URL failed — fall back to normal flow
          });

        // Also request tracks metadata if we don't have them yet
        if (tracks.length === 0) {
          requestSubtitleData();
        }
      }
    };

    chrome.runtime.onMessage.addListener(handler);
    return () => chrome.runtime.onMessage.removeListener(handler);
  }, [tracks.length, resetForNewVideo, requestSubtitleData]);

  // Fetch segments when track selection changes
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
    reload,
  };
}
