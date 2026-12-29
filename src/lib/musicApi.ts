import { LyricLine, Track } from '../types';

const AUDIUS_API = 'https://api.audius.co';
const AUDIUS_APP = 'AshharMusicWeb';
const LRCLIB_API = 'https://lrclib.net/api';

/** Allows only safe media/image URL schemes (prevents javascript:/data: injection). */
export function safeMediaUrl(raw: string | undefined | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (trimmed.startsWith('blob:')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

interface AudiusTrack {
  id?: string;
  title?: string;
  duration?: number;
  artwork?: Record<string, string>;
  user?: { name?: string; handle?: string };
}

interface ItunesTrack {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackTimeMillis?: number;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<T | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function searchAudiusTracks(query: string, limit = 16): Promise<Track[]> {
  const params = new URLSearchParams({ query: query.trim(), app_name: AUDIUS_APP });
  const data = await fetchJsonWithTimeout<{ data?: AudiusTrack[] }>(
    `${AUDIUS_API}/v1/tracks/search?${params.toString()}`,
  );
  if (!data?.data || !Array.isArray(data.data)) return [];
  return data.data
    .filter((item) => Boolean(item.id && item.title))
    .slice(0, limit)
    .map((item) => {
      const id = String(item.id);
      const art = item.artwork?.['480x480'] || item.artwork?.['1000x1000'] || item.artwork?.['150x150'] || '';
      return {
        id: `audius:${id}`,
        title: String(item.title || 'Untitled'),
        artist: String(item.user?.name || item.user?.handle || 'Independent Artist'),
        album: 'Full Stream · Audius',
        artworkUrl: safeMediaUrl(art),
        streamUrl: `${AUDIUS_API}/v1/tracks/${encodeURIComponent(id)}/stream?app_name=${AUDIUS_APP}`,
        durationSec: Math.max(1, Number(item.duration) || 180),
        source: 'audius' as const,
        isPreview: false,
      };
    });
}

export async function fetchTrendingAudius(limit = 16): Promise<Track[]> {
  const data = await fetchJsonWithTimeout<{ data?: AudiusTrack[] }>(
    `${AUDIUS_API}/v1/tracks/trending?time=week&app_name=${AUDIUS_APP}`,
  );
  if (!data?.data || !Array.isArray(data.data)) return [];
  return data.data
    .filter((item) => Boolean(item.id && item.title))
    .slice(0, limit)
    .map((item) => {
      const id = String(item.id);
      const art = item.artwork?.['480x480'] || item.artwork?.['1000x1000'] || item.artwork?.['150x150'] || '';
      return {
        id: `audius:${id}`,
        title: String(item.title || 'Untitled'),
        artist: String(item.user?.name || item.user?.handle || 'Trending Artist'),
        album: 'Trending Full Track',
        artworkUrl: safeMediaUrl(art),
        streamUrl: `${AUDIUS_API}/v1/tracks/${encodeURIComponent(id)}/stream?app_name=${AUDIUS_APP}`,
        durationSec: Math.max(1, Number(item.duration) || 180),
        source: 'audius' as const,
        isPreview: false,
      };
    });
}

export async function searchItunesCatalog(query: string, limit = 16): Promise<Track[]> {
  const params = new URLSearchParams({
    term: query.trim(),
    media: 'music',
    entity: 'song',
    country: 'IN',
    limit: String(limit),
  });
  const data = await fetchJsonWithTimeout<{ results?: ItunesTrack[] }>(
    `https://itunes.apple.com/search?${params.toString()}`,
  );
  if (!data?.results || !Array.isArray(data.results)) return [];
  return data.results
    .filter((item) => Boolean(item.trackId && item.trackName && item.previewUrl))
    .map((item) => {
      const art = (item.artworkUrl100 || '').replace('100x100bb', '600x600bb');
      return {
        id: `itunes:${item.trackId}`,
        title: String(item.trackName),
        artist: String(item.artistName || 'Unknown Artist'),
        album: String(item.collectionName || 'Single'),
        artworkUrl: safeMediaUrl(art),
        streamUrl: safeMediaUrl(item.previewUrl),
        durationSec: 30,
        source: 'itunes' as const,
        isPreview: true,
      };
    });
}

export async function searchAllMusic(query: string): Promise<{ fullTracks: Track[]; catalogPreviews: Track[] }> {
  const trimmed = query.trim();
  if (!trimmed) return { fullTracks: [], catalogPreviews: [] };
  const [fullTracks, catalogPreviews] = await Promise.all([
    searchAudiusTracks(trimmed, 14),
    searchItunesCatalog(trimmed, 14),
  ]);
  return { fullTracks, catalogPreviews };
}

export function parseLrc(lrcText: string): LyricLine[] {
  const result: LyricLine[] = [];
  const tagRegex = /\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g;
  for (const rawLine of lrcText.split(/\r?\n/)) {
    const times: number[] = [];
    let match: RegExpExecArray | null;
    tagRegex.lastIndex = 0;
    while ((match = tagRegex.exec(rawLine)) !== null) {
      const min = Number(match[1]);
      const sec = Number(match[2]);
      const frac = match[3] || '0';
      const fracSec = frac.length === 3 ? Number(frac) / 1000 : frac.length === 2 ? Number(frac) / 100 : Number(frac) / 10;
      times.push(min * 60 + sec + fracSec);
    }
    const text = rawLine.replace(tagRegex, '').trim();
    if (!text || times.length === 0) continue;
    for (const timeSec of times) {
      result.push({ timeSec, text });
    }
  }
  return result.sort((a, b) => a.timeSec - b.timeSec);
}

interface LrcLibRecord {
  syncedLyrics?: string;
  plainLyrics?: string;
}

export async function fetchLyrics(title: string, artist: string): Promise<{ synced: LyricLine[]; plain: string[] }> {
  if (!title.trim()) return { synced: [], plain: [] };
  const params = new URLSearchParams({ track_name: title.trim(), artist_name: artist.trim() });
  let rec = await fetchJsonWithTimeout<LrcLibRecord>(`${LRCLIB_API}/get?${params.toString()}`, 7000);
  if (!rec || (!rec.syncedLyrics && !rec.plainLyrics)) {
    const list = await fetchJsonWithTimeout<LrcLibRecord[]>(
      `${LRCLIB_API}/search?${new URLSearchParams({ q: `${title} ${artist}`.trim() }).toString()}`,
      7000,
    );
    if (Array.isArray(list) && list.length > 0) {
      rec = list.find((c) => Boolean(c.syncedLyrics)) || list[0];
    }
  }
  if (!rec) return { synced: [], plain: [] };
  const synced = rec.syncedLyrics ? parseLrc(rec.syncedLyrics) : [];
  const plain = rec.plainLyrics
    ? rec.plainLyrics
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
    : [];
  return { synced, plain };
}

export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
