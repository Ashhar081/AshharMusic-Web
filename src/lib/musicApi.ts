import { LyricLine, Track } from '../types';

const FULL_CATALOG_API = 'https://saavn.sumit.co/api';
const AUDIUS_API = 'https://api.audius.co';
const AUDIUS_APP = 'AshharMusicWeb';
const LRCLIB_API = 'https://lrclib.net/api';

/** Safely decodes common HTML entities returned by catalog APIs without using innerHTML. */
function decodeEntities(raw: string | undefined | null): string {
  if (!raw) return '';
  return String(raw)
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#x27;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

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

interface CatalogMediaItem {
  quality?: string;
  url?: string;
}

interface CatalogArtistItem {
  name?: string;
}

interface CatalogSong {
  id?: string;
  name?: string;
  duration?: number | string;
  album?: { name?: string };
  artists?: { primary?: CatalogArtistItem[]; featured?: CatalogArtistItem[] };
  image?: CatalogMediaItem[];
  downloadUrl?: CatalogMediaItem[];
}

interface AudiusTrack {
  id?: string;
  title?: string;
  duration?: number;
  artwork?: Record<string, string>;
  user?: { name?: string; handle?: string };
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8500): Promise<T | null> {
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

function pickBestAudio(items: CatalogMediaItem[] | undefined): { url: string; quality: string } {
  if (!Array.isArray(items) || items.length === 0) return { url: '', quality: '' };
  const preferred = ['320kbps', '160kbps', '96kbps', '48kbps', '12kbps'];
  for (const q of preferred) {
    const found = items.find((d) => d.quality === q && d.url);
    if (found?.url) return { url: safeMediaUrl(found.url), quality: q };
  }
  const last = items[items.length - 1];
  return { url: safeMediaUrl(last?.url), quality: last?.quality || 'HD' };
}

function pickBestImage(items: CatalogMediaItem[] | undefined): string {
  if (!Array.isArray(items) || items.length === 0) return '';
  const preferred = ['500x500', '150x150', '50x50'];
  for (const q of preferred) {
    const found = items.find((d) => d.quality === q && d.url);
    if (found?.url) return safeMediaUrl(found.url);
  }
  return safeMediaUrl(items[items.length - 1]?.url);
}

/** Searches full-length 320kbps songs across Bollywood, Hindi, Punjabi, Lofi, South Indian & Global catalogs. */
export async function searchFullCatalog(query: string, limit = 18): Promise<Track[]> {
  const params = new URLSearchParams({ query: query.trim(), limit: String(limit) });
  const data = await fetchJsonWithTimeout<{ success?: boolean; data?: { results?: CatalogSong[] } }>(
    `${FULL_CATALOG_API}/search/songs?${params.toString()}`,
  );
  const results = data?.data?.results;
  if (!Array.isArray(results)) return [];
  const tracks: Track[] = [];
  for (const item of results) {
    const audio = pickBestAudio(item.downloadUrl);
    if (!item.id || !item.name || !audio.url) continue;
    const primary = (item.artists?.primary || []).map((a) => decodeEntities(a.name)).filter(Boolean);
    const featured = (item.artists?.featured || []).map((a) => decodeEntities(a.name)).filter(Boolean);
    const artistNames = [...primary, ...featured.filter((f) => !primary.includes(f))].slice(0, 3).join(', ');
    tracks.push({
      id: `cat:${item.id}`,
      title: decodeEntities(item.name),
      artist: artistNames || 'Unknown Artist',
      album: decodeEntities(item.album?.name) || 'Single',
      artworkUrl: pickBestImage(item.image),
      streamUrl: audio.url,
      durationSec: Math.max(1, Number(item.duration) || 180),
      source: 'catalog',
      quality: audio.quality,
    });
  }
  return tracks;
}

export async function searchAudiusTracks(query: string, limit = 12): Promise<Track[]> {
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
        album: 'Full Stream · Indie',
        artworkUrl: safeMediaUrl(art),
        streamUrl: `${AUDIUS_API}/v1/tracks/${encodeURIComponent(id)}/stream?app_name=${AUDIUS_APP}`,
        durationSec: Math.max(1, Number(item.duration) || 180),
        source: 'audius' as const,
        quality: 'Full',
      };
    });
}

export async function fetchHomeShelves(): Promise<{
  hindiTrending: Track[];
  punjabiHits: Track[];
  lofiNight: Track[];
}> {
  const [hindiTrending, punjabiHits, lofiNight] = await Promise.all([
    searchFullCatalog('Arijit Singh hits', 10),
    searchFullCatalog('Diljit Dosanjh Karan Aujla', 10),
    searchFullCatalog('Hindi lofi romantic', 10),
  ]);
  return { hindiTrending, punjabiHits, lofiNight };
}

export async function searchAllMusic(query: string): Promise<{ primaryTracks: Track[]; indieTracks: Track[] }> {
  const trimmed = query.trim();
  if (!trimmed) return { primaryTracks: [], indieTracks: [] };
  const [primaryTracks, indieTracks] = await Promise.all([
    searchFullCatalog(trimmed, 20),
    searchAudiusTracks(trimmed, 10),
  ]);
  return { primaryTracks, indieTracks };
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
