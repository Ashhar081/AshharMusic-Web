import { Playlist, Track } from '../types';

const KEYS = {
  liked: 'am_web_liked_v1',
  recent: 'am_web_recent_v1',
  playlists: 'am_web_playlists_v1',
  volume: 'am_web_volume_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / private browsing errors
  }
}

export function loadLikedTracks(): Track[] {
  return readJson<Track[]>(KEYS.liked, []).filter((t) => t.source !== 'local');
}

export function saveLikedTracks(tracks: Track[]): void {
  writeJson(KEYS.liked, tracks.filter((t) => t.source !== 'local').slice(0, 200));
}

export function loadRecentTracks(): Track[] {
  return readJson<Track[]>(KEYS.recent, []).filter((t) => t.source !== 'local');
}

export function saveRecentTracks(tracks: Track[]): void {
  writeJson(KEYS.recent, tracks.filter((t) => t.source !== 'local').slice(0, 24));
}

export function loadPlaylists(): Playlist[] {
  return readJson<Playlist[]>(KEYS.playlists, [
    { id: 'pl_favorites', name: 'Late Night Vibes', trackIds: [], createdAt: Date.now() },
  ]);
}

export function savePlaylists(playlists: Playlist[]): void {
  writeJson(KEYS.playlists, playlists);
}

export function loadVolume(): number {
  const v = readJson<number>(KEYS.volume, 0.85);
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.85;
}

export function saveVolume(volume: number): void {
  writeJson(KEYS.volume, Math.min(1, Math.max(0, volume)));
}
