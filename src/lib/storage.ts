import { AccountState, AppSettings, PlayLogEntry, Playlist, SubscriptionState, Track } from '../types';
import { DEFAULT_HOME_SECTION_ORDER, DEFAULT_SETTINGS } from './constants';

const KEYS = {
  settings: 'am_web_settings_v3',
  liked: 'am_web_liked_v1',
  recent: 'am_web_recent_v1',
  playlists: 'am_web_playlists_v1',
  playLog: 'am_web_playlog_v3',
  recentSearches: 'am_web_searches_v3',
  volume: 'am_web_volume_v1',
  account: 'am_web_account_v3',
  subscription: 'am_web_subscription_v3',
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
    // ignore quota / private mode
  }
}

export function loadSettings(): AppSettings {
  const saved = readJson<Partial<AppSettings>>(KEYS.settings, {});
  const mergedOrder = Array.isArray(saved.homeSectionOrder) && saved.homeSectionOrder.length > 0
    ? [
        ...saved.homeSectionOrder,
        ...DEFAULT_HOME_SECTION_ORDER.filter((s) => !saved.homeSectionOrder!.includes(s)),
      ]
    : [...DEFAULT_HOME_SECTION_ORDER];
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    homeSectionOrder: mergedOrder,
    eqGainsDb:
      Array.isArray(saved.eqGainsDb) && saved.eqGainsDb.length === 15
        ? saved.eqGainsDb
        : [...DEFAULT_SETTINGS.eqGainsDb],
  };
}

export function saveSettings(settings: AppSettings): void {
  writeJson(KEYS.settings, settings);
}

export function loadLikedTracks(): Track[] {
  return readJson<Track[]>(KEYS.liked, []).filter((t) => t.source !== 'local');
}
export function saveLikedTracks(tracks: Track[]): void {
  writeJson(KEYS.liked, tracks.filter((t) => t.source !== 'local').slice(0, 300));
}

export function loadRecentTracks(): Track[] {
  return readJson<Track[]>(KEYS.recent, []).filter((t) => t.source !== 'local');
}
export function saveRecentTracks(tracks: Track[]): void {
  writeJson(KEYS.recent, tracks.filter((t) => t.source !== 'local').slice(0, 40));
}

export function loadPlaylists(): Playlist[] {
  return readJson<Playlist[]>(KEYS.playlists, [
    { id: 'pl_favorites', name: 'Late Night Vibes', trackIds: [], tracks: [], pinned: true, source: 'user', createdAt: Date.now() },
  ]);
}
export function savePlaylists(playlists: Playlist[]): void {
  const safe = playlists.map((p) => ({
    ...p,
    tracks: (p.tracks || []).filter((t) => t.source !== 'local'),
  }));
  writeJson(KEYS.playlists, safe);
}

export function loadPlayLog(): PlayLogEntry[] {
  return readJson<PlayLogEntry[]>(KEYS.playLog, []).slice(0, 1000);
}
export function savePlayLog(log: PlayLogEntry[]): void {
  const safe = log
    .slice(0, 1000)
    .map((e) => ({ ...e, track: e.track.source === 'local' ? { ...e.track, streamUrl: '' } : e.track }));
  writeJson(KEYS.playLog, safe);
}

export function loadRecentSearches(): string[] {
  return readJson<string[]>(KEYS.recentSearches, []).slice(0, 12);
}
export function saveRecentSearches(items: string[]): void {
  writeJson(KEYS.recentSearches, items.slice(0, 12));
}

export function loadVolume(): number {
  const v = readJson<number>(KEYS.volume, 0.85);
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.85;
}
export function saveVolume(volume: number): void {
  writeJson(KEYS.volume, Math.min(1, Math.max(0, volume)));
}

export const EMPTY_ACCOUNT: AccountState = {
  signedIn: false,
  customerId: '',
  name: '',
  email: '',
  mobileNumber: '',
  sessionToken: '',
};

export function loadAccount(): AccountState {
  return { ...EMPTY_ACCOUNT, ...readJson<Partial<AccountState>>(KEYS.account, {}) };
}
export function saveAccount(acc: AccountState): void {
  writeJson(KEYS.account, acc);
}

export const EMPTY_SUBSCRIPTION: SubscriptionState = {
  subscriberId: '',
  activePlanId: 'ashharmusic_pro_monthly',
  status: 'NONE',
  active: false,
  jamPassActive: false,
  jamPassStatus: 'NONE',
  jamPassSecondsRemaining: 0,
  ownerMasterActive: false,
  amountRupees: '11.00',
  daysRemaining: 0,
  autoVerificationReady: false,
  onlineObserversCount: 0,
};

export function getOrCreateWebSubscriberId(account?: AccountState): string {
  if (account?.signedIn && account.customerId) {
    return `am_acc_${account.customerId.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 48)}`;
  }
  const existing = window.localStorage.getItem('am_web_sub_id_v3');
  if (existing) return existing;
  const rand = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    : Math.random().toString(36).slice(2, 18);
  const id = `am_web_${rand}`;
  try {
    window.localStorage.setItem('am_web_sub_id_v3', id);
  } catch {
    // ignore
  }
  return id;
}

export function loadSubscription(): SubscriptionState {
  return { ...EMPTY_SUBSCRIPTION, ...readJson<Partial<SubscriptionState>>(KEYS.subscription, {}) };
}
export function saveSubscription(sub: SubscriptionState): void {
  writeJson(KEYS.subscription, sub);
}

export function triggerDownload(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportPlaylistM3U(name: string, tracks: Track[]): void {
  const lines = ['#EXTM3U', `#PLAYLIST:${name}`];
  for (const t of tracks) {
    lines.push(`#EXTINF:${Math.round(t.durationSec)},${t.artist} - ${t.title}`);
    lines.push(t.streamUrl || `${t.artist} - ${t.title}`);
  }
  triggerDownload(`${name.replace(/[^a-z0-9-_ ]/gi, '_')}.m3u`, lines.join('\n'), 'audio/x-mpegurl');
}

export function exportPlaylistCSV(name: string, tracks: Track[]): void {
  const esc = (s: string) => `"${String(s || '').replace(/"/g, '""')}"`;
  const rows = ['Title,Artist,Album,DurationSec,Source,Quality'];
  for (const t of tracks) {
    rows.push([esc(t.title), esc(t.artist), esc(t.album), t.durationSec, esc(t.source), esc(t.quality || '')].join(','));
  }
  triggerDownload(`${name.replace(/[^a-z0-9-_ ]/gi, '_')}.csv`, rows.join('\n'), 'text/csv;charset=utf-8');
}

export function exportFullBackup(data: {
  settings: AppSettings;
  liked: Track[];
  playlists: Playlist[];
  playLog: PlayLogEntry[];
}): void {
  const payload = {
    app: 'AshharMusic',
    version: '2.1',
    exportedAt: new Date().toISOString(),
    ...data,
  };
  triggerDownload(
    `AshharMusic-Backup-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(payload, null, 2),
    'application/json',
  );
}
