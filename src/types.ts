export type TrackSource = 'audius' | 'itunes' | 'local';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string;
  streamUrl: string;
  durationSec: number;
  source: TrackSource;
  isPreview?: boolean;
}

export interface LyricLine {
  timeSec: number;
  text: string;
}

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
}

export type ViewId = 'home' | 'search' | 'library' | 'local' | 'lyrics' | 'install';

export type RepeatMode = 'off' | 'all' | 'one';
