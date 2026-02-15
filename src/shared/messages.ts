export interface SubtitleData {
  tracks: import('../content/utils/youtube-api').CaptionTrack[];
  translationLanguages: import('../content/utils/youtube-api').TranslationLanguage[];
}

export type MessageType =
  | { type: 'GET_SUBTITLE_DATA' }
  | { type: 'SUBTITLE_DATA'; data: SubtitleData }
  | { type: 'TIME_UPDATE'; currentTime: number }
  | { type: 'SEEK_TO'; time: number }
  | { type: 'OPEN_SIDE_PANEL' }
  | { type: 'DOWNLOAD'; content: string; filename: string; mimeType: string }
  | { type: 'VIDEO_CHANGED'; videoId?: string }
  | { type: 'TIMEDTEXT_URL'; url: string; videoId?: string }
  | { type: 'FETCH_SUBTITLES'; baseUrl?: string; tlang?: string; url?: string };
