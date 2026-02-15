import { useState, useEffect, useCallback, useRef } from 'react';
import type {
  CaptionTrack,
  TranslationLanguage,
  SubtitleSegment,
} from '../utils/youtube-api';
import { fetchSubtitlesViaContent } from '../utils/fetch-via-content';

const RETRY_DELAY_MS = 2000;

// Hook to load and manage subtitle tracks and segments via messaging
export function useSubtitles() {
  const [tracks, setTracks] = useState<CaptionTrack[]>([]);
  const [translationLanguages, setTranslationLanguages] = useState<TranslationLanguage[]>([]);
  const [segments, setSegments] = useState<SubtitleSegment[]>([]);
  const [selectedTrackIndex, setSelectedTrackIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [videoTitle, setVideoTitle] = useState('Unknown Video');
  const videoIdRef = useRef<string | undefined>();
  const segmentsRef = useRef<SubtitleSegment[]>([]);
  // Keep ref in sync with state for use in message handlers
  useEffect(() => { segmentsRef.current = segments; }, [segments]);
  const retriedRef = useRef(false);
  const cachedTimedtextUrlRef = useRef<string | null>(null);

  // Try fetching segments via cached timedtext URL (fallback path)
  const tryFetchViaCachedUrl = useCallback(() => {
    const url = cachedTimedtextUrlRef.current;
    if (!url) return false;

    fetchSubtitlesViaContent({ url })
      .then((segs) => {
        if (segs.length > 0) {
          setSegments(segs);
          setError(null);
          setLoading(false);
        }
      })
      .catch(() => {});

    return true;
  }, []);

  // Request subtitle data from service worker (uses MAIN world extraction)
  const requestSubtitleData = useCallback((retry = false) => {
    chrome.runtime.sendMessage({ type: 'GET_SUBTITLE_DATA' }, (response) => {
      if (chrome.runtime.lastError || !response) {
        if (!retry && !retriedRef.current) {
          retriedRef.current = true;
          setTimeout(() => requestSubtitleData(true), RETRY_DELAY_MS);
          return;
        }
        setError('Could not extract subtitle data');
        setLoading(false);
        return;
      }
      const { tracks: captionTracks, translationLanguages: transLangs, timedtextUrl, videoId: vid } = response;

      // Store videoId and title from active tab
      if (vid) {
        videoIdRef.current = vid;
        setVideoId(vid);
      }
      if (response.videoTitle) {
        setVideoTitle(response.videoTitle);
      }

      // Store cached timedtext URL for fallback
      if (timedtextUrl) {
        cachedTimedtextUrlRef.current = timedtextUrl;
      }

      setTracks(captionTracks);
      setTranslationLanguages(transLangs);

      if (captionTracks.length === 0) {
        // Tracks extraction failed — try cached timedtext URL before retrying
        if (timedtextUrl) {
          tryFetchViaCachedUrl();
          return;
        }
        if (!retry && !retriedRef.current) {
          retriedRef.current = true;
          setTimeout(() => requestSubtitleData(true), RETRY_DELAY_MS);
          return;
        }
        setError('Subtitles unavailable for this video');
        setLoading(false);
      }
    });
  }, [tryFetchViaCachedUrl]);

  // Reset state for a new video
  const resetForNewVideo = useCallback((newVideoId?: string) => {
    videoIdRef.current = newVideoId;
    setVideoId(newVideoId ?? null);
    retriedRef.current = false;
    cachedTimedtextUrlRef.current = null;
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
        // Skip if video hasn't actually changed (dedup from content script + service worker)
        if (message.videoId && message.videoId === videoIdRef.current) return;
        resetForNewVideo(message.videoId);
        setTimeout(() => requestSubtitleData(), 500);
      }

      if (message.type === 'TIMEDTEXT_URL' && message.url) {
        // Only accept timedtext URL for the current video
        if (message.videoId && videoIdRef.current && message.videoId !== videoIdRef.current) return;
        cachedTimedtextUrlRef.current = message.url;
        // Only fetch via timedtext URL if we don't have segments yet (fallback path)
        if (segmentsRef.current.length === 0) {
          fetchSubtitlesViaContent({ url: message.url })
            .then((segs) => {
              setSegments(segs);
              setError(null);
              setLoading(false);
            })
            .catch(() => {});
        }
      }
    };

    chrome.runtime.onMessage.addListener(handler);
    return () => chrome.runtime.onMessage.removeListener(handler);
  }, [resetForNewVideo, requestSubtitleData]);

  // Fetch segments when track selection changes (via content script)
  useEffect(() => {
    if (tracks.length === 0) return;
    const track = tracks[selectedTrackIndex];
    if (!track) return;

    setLoading(true);
    setError(null);
    fetchSubtitlesViaContent({ baseUrl: track.baseUrl })
      .then(setSegments)
      .catch((e) => {
        // If fetching via track baseUrl fails, try cached timedtext URL
        if (cachedTimedtextUrlRef.current) {
          return fetchSubtitlesViaContent({ url: cachedTimedtextUrlRef.current })
            .then(setSegments);
        }
        throw e;
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [tracks, selectedTrackIndex]);

  return {
    tracks,
    translationLanguages,
    segments,
    videoId,
    videoTitle,
    selectedTrackIndex,
    setSelectedTrackIndex,
    loading,
    error,
    reload,
  };
}
