import { LyricLine, Track } from '../types';
import { resilientFetchJson } from './resilience';

const FULL_CATALOG_API = 'https://saavn.sumit.co/api';
const AUDIUS_API = 'https://api.audius.co';
const AUDIUS_APP = 'AshharMusicWeb';
const LRCLIB_API = 'https://lrclib.net/api';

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

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = 8500,
  opts?: { cacheTtlMs?: number; cancelKey?: string; retries?: number },
): Promise<T | null> {
  return resilientFetchJson<T>(url, {
    timeoutMs,
    retries: opts?.retries ?? 2,
    cacheTtlMs: opts?.cacheTtlMs ?? 180_000,
    cancelKey: opts?.cancelKey,
  });
}

function pickBestAudio(
  items: CatalogMediaItem[] | undefined,
  preferredTop: '320kbps' | '160kbps' | '96kbps' = '320kbps',
): { url: string; quality: string } {
  if (!Array.isArray(items) || items.length === 0) return { url: '', quality: '' };
  const allOrder = ['320kbps', '160kbps', '96kbps', '48kbps', '12kbps'];
  const startIdx = Math.max(0, allOrder.indexOf(preferredTop));
  const preferred = [...allOrder.slice(startIdx), ...allOrder.slice(0, startIdx)];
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

function deduplicateTracks(tracks: Track[]): Track[] {
  const seen = new Set<string>();
  return tracks.filter((t) => {
    const baseTitle = t.title.toLowerCase().replace(/\s*\(from[^)]*\)\s*/g, '').replace(/[^a-z0-9]/g, '');
    const baseArtist = t.artist.toLowerCase().split(',')[0].replace(/[^a-z0-9]/g, '');
    const key = `${baseTitle}:${baseArtist}`;
    if (baseTitle && seen.has(key)) return false;
    if (baseTitle) seen.add(key);
    return true;
  });
}

export async function searchFullCatalog(
  query: string,
  limit = 18,
  qualityPref: '320kbps' | '160kbps' | '96kbps' = '320kbps',
  cancelKey?: string,
): Promise<Track[]> {
  if (!query.trim()) return [];
  const params = new URLSearchParams({ query: query.trim(), limit: String(limit) });
  const data = await fetchJsonWithTimeout<{ success?: boolean; data?: { results?: CatalogSong[] } }>(
    `${FULL_CATALOG_API}/search/songs?${params.toString()}`,
    8500,
    { cacheTtlMs: 180_000, cancelKey },
  );
  const results = data?.data?.results;
  if (!Array.isArray(results)) return [];
  const tracks: Track[] = [];
  for (const item of results) {
    const audio = pickBestAudio(item.downloadUrl, qualityPref);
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
  return deduplicateTracks(tracks);
}

export async function searchAudiusTracks(query: string, limit = 12): Promise<Track[]> {
  if (!query.trim()) return [];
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
        album: 'Indie Full Stream',
        artworkUrl: safeMediaUrl(art),
        streamUrl: `${AUDIUS_API}/v1/tracks/${encodeURIComponent(id)}/stream?app_name=${AUDIUS_APP}`,
        durationSec: Math.max(1, Number(item.duration) || 180),
        source: 'audius' as const,
        quality: 'Full',
      };
    });
}

export async function fetchFeedShelves(
  qualityPref: '320kbps' | '160kbps' | '96kbps' = '320kbps',
): Promise<{
  hindiTrending: Track[];
  punjabiHits: Track[];
  lofiNight: Track[];
  indieFresh: Track[];
}> {
  const [hindiTrending, punjabiHits, lofiNight, indieFresh] = await Promise.all([
    searchFullCatalog('Arijit Singh hits', 14, qualityPref),
    searchFullCatalog('Diljit Dosanjh Karan Aujla', 14, qualityPref),
    searchFullCatalog('Hindi lofi romantic', 14, qualityPref),
    searchAudiusTracks('chill lofi indie', 10),
  ]);
  return {
    hindiTrending: hindiTrending.slice(0, 12),
    punjabiHits: punjabiHits.filter((t) => t.durationSec < 600).slice(0, 12),
    lofiNight: lofiNight.filter((t) => t.durationSec < 600).slice(0, 12),
    indieFresh: indieFresh.slice(0, 10),
  };
}

export async function searchAllMusic(
  query: string,
  qualityPref: '320kbps' | '160kbps' | '96kbps' = '320kbps',
): Promise<{ primaryTracks: Track[]; indieTracks: Track[] }> {
  const trimmed = query.trim();
  if (!trimmed) return { primaryTracks: [], indieTracks: [] };
  const [primaryTracks, indieTracks] = await Promise.all([
    searchFullCatalog(trimmed, 24, qualityPref, 'search_primary'),
    searchAudiusTracks(trimmed, 12),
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
  const cleanTitle = title.replace(/\s*\(From[^)]*\)/gi, '').trim();
  const cleanArtist = artist.split(',')[0].trim();
  const params = new URLSearchParams({ track_name: cleanTitle, artist_name: cleanArtist });
  let rec = await fetchJsonWithTimeout<LrcLibRecord>(`${LRCLIB_API}/get?${params.toString()}`, 7000);
  if (!rec || (!rec.syncedLyrics && !rec.plainLyrics)) {
    const list = await fetchJsonWithTimeout<LrcLibRecord[]>(
      `${LRCLIB_API}/search?${new URLSearchParams({ q: `${cleanTitle} ${cleanArtist}`.trim() }).toString()}`,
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

export function hexToRgbString(hex: string): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return '30, 215, 96';
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

export function readableOnAccent(hex: string): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return '#080A09';
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.56 ? '#080A09' : '#FFFFFF';
}

/** Samples dominant vibrant + deep tones from artwork for Fluid / Monet Now Playing backgrounds. */
export async function extractArtworkPalette(artworkUrl: string): Promise<[string, string, string]> {
  const fallback: [string, string, string] = ['#1ED760', '#0F3D24', '#0A1014'];
  if (!artworkUrl) return fallback;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      const t = window.setTimeout(() => reject(new Error('timeout')), 4000);
      img.onload = () => {
        window.clearTimeout(t);
        resolve();
      };
      img.onerror = () => {
        window.clearTimeout(t);
        reject(new Error('error'));
      };
      img.src = artworkUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 24;
    canvas.height = 24;
    const ctx = canvas.getContext('2d');
    if (!ctx) return fallback;
    ctx.drawImage(img, 0, 0, 24, 24);
    const data = ctx.getImageData(0, 0, 24, 24).data;
    const buckets = [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    for (let i = 0; i < data.length; i += 16) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = (r + g + b) / 3;
      const idx = lum > 155 ? 0 : lum > 75 ? 1 : 2;
      buckets[idx][0] += r;
      buckets[idx][1] += g;
      buckets[idx][2] += b;
      buckets[idx][3] += 1;
    }
    const fmt = (b: number[], fb: string) => {
      if (b[3] === 0) return fb;
      const r = Math.round(b[0] / b[3]);
      const g = Math.round(b[1] / b[3]);
      const bl = Math.round(b[2] / b[3]);
      return `rgb(${r}, ${g}, ${bl})`;
    };
    return [fmt(buckets[0], fallback[0]), fmt(buckets[1], fallback[1]), fmt(buckets[2], fallback[2])];
  } catch {
    return fallback;
  }
}
