import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Clock,
  Crown,
  Download,
  FolderOpen,
  Heart,
  MoreVertical,
  Music2,
  Pin,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AccountState,
  AppSettings,
  DetailTarget,
  HomeSectionId,
  JamTrackPayload,
  LyricLine,
  PlayLogEntry,
  Playlist,
  RepeatMode,
  SubscriptionState,
  Track,
  ViewId,
} from './types';
import { APP_FONTS, GENRE_CARDS, MOOD_CHIPS, PLAN_JAM_3H, PLAN_PRO_MONTHLY } from './lib/constants';
import {
  fetchFeedShelves,
  fetchLyrics,
  formatTime,
  hexToRgbString,
  readableOnAccent,
  searchAllMusic,
  searchFullCatalog,
} from './lib/musicApi';
import { audioEngine } from './lib/audioEngine';
import {
  exportPlaylistCSV,
  exportPlaylistM3U,
  getOrCreateWebSubscriberId,
  loadAccount,
  loadLikedTracks,
  loadPlayLog,
  loadPlaylists,
  loadRecentSearches,
  loadRecentTracks,
  loadSettings,
  loadSubscription,
  loadVolume,
  saveAccount,
  saveLikedTracks,
  savePlayLog,
  savePlaylists,
  saveRecentSearches,
  saveRecentTracks,
  saveSettings,
  saveSubscription,
  saveVolume,
} from './lib/storage';
import { DesktopSideRail, MobileBottomNav } from './components/BottomNav';
import { MiniPlayer } from './components/MiniPlayer';
import { FullPlayerModal } from './components/FullPlayerModal';
import { EqualizerModal } from './components/EqualizerModal';
import { ShareCardModal } from './components/ShareCardModal';
import { WrappedModal } from './components/WrappedModal';
import { AccountProModal } from './components/AccountProModal';
import { JamModal } from './components/JamModal';
import { SettingsView } from './components/SettingsView';
import { DetailOverlay, TrackContextMenu } from './components/DetailViews';
import { InstallSheet } from './components/InstallSheet';
import { AppNotification, NotificationInbox } from './components/NotificationInbox';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function formatDayLabel(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Today';
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [view, setView] = useState<ViewId>('feed');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [account, setAccount] = useState<AccountState>(() => loadAccount());
  const [subscription, setSubscription] = useState<SubscriptionState>(() => loadSubscription());

  // Library & History
  const [liked, setLiked] = useState<Track[]>(() => loadLikedTracks());
  const [recent, setRecent] = useState<Track[]>(() => loadRecentTracks());
  const [localTracks, setLocalTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>(() => loadPlaylists());
  const [playLog, setPlayLog] = useState<PlayLogEntry[]>(() => loadPlayLog());
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());
  const [libFilter, setLibFilter] = useState<'all' | 'liked' | 'local' | 'pinned'>('all');
  const [newPlaylistName, setNewPlaylistName] = useState('');

  // Feed shelves
  const [activeMood, setActiveMood] = useState('all');
  const [hindiTrending, setHindiTrending] = useState<Track[]>([]);
  const [punjabiHits, setPunjabiHits] = useState<Track[]>([]);
  const [lofiNight, setLofiNight] = useState<Track[]>([]);
  const [indieFresh, setIndieFresh] = useState<Track[]>([]);
  const [moodTracks, setMoodTracks] = useState<Track[]>([]);
  const [feedLoading, setFeedLoading] = useState(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchTab, setSearchTab] = useState<'all' | 'songs' | 'indie'>('all');
  const [primaryResults, setPrimaryResults] = useState<Track[]>([]);
  const [indieResults, setIndieResults] = useState<Track[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  // Stats state
  const [statsRange, setStatsRange] = useState<'today' | '7d' | '30d' | 'all'>('all');
  const [statsSort, setStatsSort] = useState<'recent' | 'most'>('recent');

  // Playback state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loggedTrackRef = useRef<string>('');
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(() => loadVolume());
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [sleepEndMs, setSleepEndMs] = useState<number | null>(null);
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);

  // Lyrics
  const [lyrics, setLyrics] = useState<LyricLine[]>([]);
  const [plainLyrics, setPlainLyrics] = useState<string[]>([]);
  const [lyricsLoading, setLyricsLoading] = useState(false);

  // Overlays & modals
  const [fullPlayerOpen, setFullPlayerOpen] = useState(false);
  const [fullPlayerTab, setFullPlayerTab] = useState<'art' | 'lyrics' | 'queue'>('art');
  const [eqOpen, setEqOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const [jamOpen, setJamOpen] = useState(false);
  const [jamConnected, setJamConnected] = useState(false);
  const [unreadDms, setUnreadDms] = useState(0);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountInitTab, setAccountInitTab] = useState<'account' | 'plans'>('account');
  const [accountInitPlan, setAccountInitPlan] = useState<'ashharmusic_pro_monthly' | 'ashharmusic_jam_3h'>(PLAN_PRO_MONTHLY);
  const [installOpen, setInstallOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [menuTrack, setMenuTrack] = useState<Track | null>(null);
  const [detailTarget, setDetailTarget] = useState<DetailTarget>(null);
  const [dragOver, setDragOver] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [feedError, setFeedError] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const scrollPositionsRef = useRef<Record<string, number>>({});
  const localInputRef = useRef<HTMLInputElement | null>(null);
  const importPlRef = useRef<HTMLInputElement | null>(null);

  const subscriberId = useMemo(() => getOrCreateWebSubscriberId(account), [account]);
  const likedIds = useMemo(() => new Set(liked.map((t) => t.id)), [liked]);
  const excludedIds = useMemo(() => new Set(settings.excludedTrackIds), [settings.excludedTrackIds]);

  const pushNotification = useCallback((title: string, body: string) => {
    setNotifications((prev) => [
      { id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, title, body, timestamp: Date.now(), read: false },
      ...prev,
    ].slice(0, 40));
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  // Online / offline resilience listener
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      pushNotification('Back online', 'Full streaming & Jam sync are active again.');
    };
    const onOffline = () => {
      setIsOnline(false);
      pushNotification('Offline mode', 'Local MP3/FLAC files and saved app shell continue working.');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [pushNotification]);

  const handleSelectView = useCallback((next: ViewId) => {
    if (mainScrollRef.current) {
      scrollPositionsRef.current[view] = mainScrollRef.current.scrollTop;
    }
    setView(next);
    window.requestAnimationFrame(() => {
      if (mainScrollRef.current) {
        mainScrollRef.current.scrollTop = scrollPositionsRef.current[next] || 0;
      }
    });
  }, [view]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(''), 3000);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Splash timeout
  useEffect(() => {
    const t = window.setTimeout(() => setShowSplash(false), 1520);
    return () => window.clearTimeout(t);
  }, []);

  // PWA install prompt listener
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Apply theme, AMOLED, dynamic accent, font, bold font to documentElement
  useEffect(() => {
    const root = document.documentElement;
    const sysDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;
    const useLight = settings.themeMode === 'light' || (settings.themeMode === 'system' && !sysDark);
    root.classList.toggle('theme-light', useLight);
    root.classList.toggle('theme-amoled', !useLight && settings.amoledBlack);
    root.classList.toggle('am-bold-font', settings.boldFont);
    root.style.setProperty('--am-accent', settings.accentHex);
    root.style.setProperty('--am-accent-rgb', hexToRgbString(settings.accentHex));
    root.style.setProperty('--am-on-accent', readableOnAccent(settings.accentHex));
    const fontDef = APP_FONTS.find((f) => f.id === settings.appFont) || APP_FONTS[0];
    root.style.setProperty('--am-font', fontDef.css);
    saveSettings(settings);
  }, [settings]);

  // Persist states
  useEffect(() => saveLikedTracks(liked), [liked]);
  useEffect(() => saveRecentTracks(recent), [recent]);
  useEffect(() => savePlaylists(playlists), [playlists]);
  useEffect(() => savePlayLog(playLog), [playLog]);
  useEffect(() => saveRecentSearches(recentSearches), [recentSearches]);
  useEffect(() => saveVolume(volume), [volume]);
  useEffect(() => saveAccount(account), [account]);
  useEffect(() => saveSubscription(subscription), [subscription]);

  // Sync EQ & loudness to Web Audio engine
  useEffect(() => {
    audioEngine.applyEq(settings.eqEnabled, settings.eqGainsDb);
  }, [settings.eqEnabled, settings.eqGainsDb]);
  useEffect(() => {
    audioEngine.applyNormalization(settings.loudnessNormalization);
  }, [settings.loudnessNormalization]);

  // Apply playback rate & volume to <audio>
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = muted ? 0 : volume;
    el.playbackRate = settings.playbackSpeed;
  }, [volume, muted, settings.playbackSpeed]);

  // Load feed shelves
  const refreshFeed = useCallback(async () => {
    setFeedLoading(true);
    setFeedError(false);
    const data = await fetchFeedShelves(settings.streamingQualityPref);
    setHindiTrending(data.hindiTrending);
    setPunjabiHits(data.punjabiHits);
    setLofiNight(data.lofiNight);
    setIndieFresh(data.indieFresh);
    const empty =
      data.hindiTrending.length === 0 &&
      data.punjabiHits.length === 0 &&
      data.lofiNight.length === 0 &&
      data.indieFresh.length === 0;
    if (empty) setFeedError(true);
    setFeedLoading(false);
  }, [settings.streamingQualityPref]);

  useEffect(() => {
    refreshFeed();
  }, [refreshFeed]);

  // Mood filter fetch
  useEffect(() => {
    const chip = MOOD_CHIPS.find((c) => c.id === activeMood);
    if (!chip || !chip.query) {
      setMoodTracks([]);
      return;
    }
    let active = true;
    searchFullCatalog(chip.query, 20, settings.streamingQualityPref).then((res) => {
      if (active) setMoodTracks(res);
    });
    return () => {
      active = false;
    };
  }, [activeMood, settings.streamingQualityPref]);

  // Debounced search
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setPrimaryResults([]);
      setIndieResults([]);
      return;
    }
    const timer = window.setTimeout(() => {
      setSearchLoading(true);
      searchAllMusic(q, settings.streamingQualityPref).then((res) => {
        setPrimaryResults(res.primaryTracks);
        setIndieResults(res.indieTracks);
        setSearchLoading(false);
      });
      setRecentSearches((prev) => [q, ...prev.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 10));
    }, 340);
    return () => window.clearTimeout(timer);
  }, [searchQuery, settings.streamingQualityPref]);

  // Fetch synced lyrics on track change
  useEffect(() => {
    if (!currentTrack) {
      setLyrics([]);
      setPlainLyrics([]);
      return;
    }
    let active = true;
    setLyricsLoading(true);
    fetchLyrics(currentTrack.title, currentTrack.artist).then((res) => {
      if (active) {
        setLyrics(res.synced);
        setPlainLyrics(res.plain);
        setLyricsLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [currentTrack?.id]);

  // Sleep timer countdown
  useEffect(() => {
    if (!sleepEndMs) {
      setSleepMinutesLeft(null);
      return;
    }
    const tick = () => {
      const remMs = sleepEndMs - Date.now();
      if (remMs <= 0) {
        audioRef.current?.pause();
        setIsPlaying(false);
        setSleepEndMs(null);
        setSleepMinutesLeft(null);
        showToast('Sleep timer ended — playback paused.');
      } else {
        setSleepMinutesLeft(Math.ceil(remMs / 60000));
      }
    };
    tick();
    const id = window.setInterval(tick, 10000);
    return () => window.clearInterval(id);
  }, [sleepEndMs, showToast]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const playTrack = useCallback((track: Track, newQueue?: Track[], startSec = 0) => {
    if (!track.streamUrl) {
      showToast('Re-import this local file to play it again.');
      return;
    }
    setCurrentTrack(track);
    if (newQueue && newQueue.length > 0) setQueue(newQueue);
    else setQueue((prev) => (prev.some((x) => x.id === track.id) ? prev : [track, ...prev]));
    setRecent((prev) => [track, ...prev.filter((x) => x.id !== track.id)].slice(0, 30));
    loggedTrackRef.current = '';

    const el = audioRef.current;
    if (el) {
      el.src = track.streamUrl;
      el.currentTime = startSec;
      audioEngine.attach(el);
      audioEngine.applyEq(settings.eqEnabled, settings.eqGainsDb);
      audioEngine.applyNormalization(settings.loudnessNormalization);
      el.playbackRate = settings.playbackSpeed;
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [settings.eqEnabled, settings.eqGainsDb, settings.loudnessNormalization, settings.playbackSpeed, showToast]);

  const togglePlay = useCallback(() => {
    const el = audioRef.current;
    if (!el || !currentTrack) return;
    audioEngine.attach(el);
    if (el.paused) {
      el.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, [currentTrack]);

  const handleNext = useCallback(() => {
    if (queue.length === 0 || !currentTrack) return;
    if (shuffle && queue.length > 1) {
      const others = queue.filter((t) => t.id !== currentTrack.id);
      const next = others[Math.floor(Math.random() * others.length)];
      playTrack(next, queue);
      return;
    }
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    const nextIdx = (idx + 1) % queue.length;
    if (idx === queue.length - 1 && repeatMode === 'off' && !settings.persistentShuffle) {
      setIsPlaying(false);
      return;
    }
    playTrack(queue[nextIdx], queue);
  }, [queue, currentTrack, shuffle, repeatMode, settings.persistentShuffle, playTrack]);

  const handlePrev = useCallback(() => {
    if (currentTime > 4 && audioRef.current) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (queue.length === 0 || !currentTrack) return;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    const prevIdx = (idx - 1 + queue.length) % queue.length;
    playTrack(queue[prevIdx], queue);
  }, [currentTime, queue, currentTrack, playTrack]);

  const handleSeek = useCallback((sec: number) => {
    if (audioRef.current) audioRef.current.currentTime = sec;
    setCurrentTime(sec);
  }, []);

  const toggleLike = useCallback((track: Track) => {
    setLiked((prev) => {
      const exists = prev.some((t) => t.id === track.id);
      if (exists) {
        showToast('Removed from Liked Songs');
        return prev.filter((t) => t.id !== track.id);
      }
      showToast('Added to Liked Songs');
      return [track, ...prev];
    });
  }, [showToast]);

  // OS Media Session API
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album,
        artwork: currentTrack.artworkUrl ? [{ src: currentTrack.artworkUrl, sizes: '500x500', type: 'image/jpeg' }] : [],
      });
      navigator.mediaSession.setActionHandler('play', togglePlay);
      navigator.mediaSession.setActionHandler('pause', togglePlay);
      navigator.mediaSession.setActionHandler('previoustrack', handlePrev);
      navigator.mediaSession.setActionHandler('nexttrack', handleNext);
    } catch {
      // ignore unsupported handlers
    }
  }, [currentTrack, togglePlay, handlePrev, handleNext]);

  // Desktop Keyboard Shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight' && e.shiftKey) handleNext();
      else if (e.key === 'ArrowLeft' && e.shiftKey) handlePrev();
      else if (e.key === 'ArrowRight') handleSeek(Math.min(duration, currentTime + 5));
      else if (e.key === 'ArrowLeft') handleSeek(Math.max(0, currentTime - 5));
      else if (e.key.toLowerCase() === 'm') setMuted((v) => !v);
      else if (e.key.toLowerCase() === 'l' && currentTrack) {
        setFullPlayerTab('lyrics');
        setFullPlayerOpen(true);
      } else if (e.key.toLowerCase() === 'j') setJamOpen(true);
      else if (e.key === '/') {
        e.preventDefault();
        setView('search');
      } else if (e.key === 'Escape') {
        setFullPlayerOpen(false);
        setEqOpen(false);
        setShareOpen(false);
        setWrappedOpen(false);
        setJamOpen(false);
        setAccountOpen(false);
        setInstallOpen(false);
        setMenuTrack(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay, handleNext, handlePrev, handleSeek, duration, currentTime, currentTrack]);

  // Local audio file import
  const handleLocalFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: Track[] = [];
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('audio/') && !/\.(mp3|flac|wav|m4a|ogg|aac|opus)$/i.test(file.name)) return;
      const objUrl = URL.createObjectURL(file);
      const cleanName = file.name.replace(/\.[^.]+$/, '');
      const parts = cleanName.split(' - ');
      added.push({
        id: `local:${file.name}:${file.size}`,
        title: parts.length > 1 ? parts.slice(1).join(' - ') : cleanName,
        artist: parts.length > 1 ? parts[0] : 'Local Audio File',
        album: file.name.split('.').pop()?.toUpperCase() || 'Local',
        artworkUrl: '',
        streamUrl: objUrl,
        durationSec: 180,
        source: 'local',
        quality: file.name.split('.').pop()?.toUpperCase() || 'LOCAL',
      });
    });
    if (added.length > 0) {
      setLocalTracks((prev) => [...added, ...prev]);
      showToast(`Imported ${added.length} local track(s)!`);
      if (!currentTrack) playTrack(added[0], added);
    }
  };

  // Remote Jam track sync
  const handleRemoteTrackSync = useCallback((jTrack: JamTrackPayload, play: boolean, posMs: number) => {
    if (currentTrack?.id === jTrack.id) {
      if (audioRef.current && Math.abs(audioRef.current.currentTime * 1000 - posMs) > 2500) {
        audioRef.current.currentTime = posMs / 1000;
      }
      if (play && !isPlaying) audioRef.current?.play().then(() => setIsPlaying(true)).catch(() => {});
      if (!play && isPlaying) {
        audioRef.current?.pause();
        setIsPlaying(false);
      }
      return;
    }
    searchFullCatalog(`${jTrack.title} ${jTrack.artist}`, 3, settings.streamingQualityPref).then((res) => {
      if (res[0]) playTrack(res[0], [res[0]], posMs / 1000);
    });
  }, [currentTrack?.id, isPlaying, playTrack, settings.streamingQualityPref]);

  // Mini lyric snippet
  const miniLyricText = useMemo(() => {
    if (lyrics.length === 0) return '';
    const t = currentTime + settings.lyricsOffsetSec;
    let best = '';
    for (const l of lyrics) {
      if (l.timeSec <= t + 0.15) best = l.text;
      else break;
    }
    return best;
  }, [lyrics, currentTime, settings.lyricsOffsetSec]);

  // Derived data for Home / Stats
  const filterExcl = (arr: Track[]) => arr.filter((t) => !excludedIds.has(t.id));

  const heavyRotation = useMemo(() => {
    const map = new Map<string, { track: Track; count: number }>();
    for (const e of playLog) {
      if (e.track.source === 'local' && !e.track.streamUrl) continue;
      const prev = map.get(e.track.id);
      map.set(e.track.id, { track: e.track, count: (prev?.count || 0) + 1 });
    }
    return [...map.values()].sort((a, b) => b.count - a.count).map((x) => x.track).slice(0, 12);
  }, [playLog]);

  const topArtistsDerived = useMemo(() => {
    const pool = [...hindiTrending, ...punjabiHits, ...lofiNight, ...recent];
    const map = new Map<string, { name: string; art: string }>();
    for (const t of pool) {
      const name = t.artist.split(',')[0].trim();
      if (!name || map.has(name)) continue;
      map.set(name, { name, art: t.artworkUrl });
    }
    return [...map.values()].slice(0, 12);
  }, [hindiTrending, punjabiHits, lofiNight, recent]);

  const albumsDerived = useMemo(() => {
    const pool = [...hindiTrending, ...punjabiHits, ...lofiNight];
    const map = new Map<string, { title: string; artist: string; art: string }>();
    for (const t of pool) {
      if (!t.album || t.album === 'Single' || map.has(t.album)) continue;
      map.set(t.album, { title: t.album, artist: t.artist.split(',')[0].trim(), art: t.artworkUrl });
    }
    return [...map.values()].slice(0, 12);
  }, [hindiTrending, punjabiHits, lofiNight]);

  const filteredPlayLog = useMemo(() => {
    const now = Date.now();
    const cutoff =
      statsRange === 'today'
        ? new Date().setHours(0, 0, 0, 0)
        : statsRange === '7d'
          ? now - 7 * 86400000
          : statsRange === '30d'
            ? now - 30 * 86400000
            : 0;
    return playLog.filter((e) => e.playedAt >= cutoff);
  }, [playLog, statsRange]);

  const statsSummary = useMemo(() => {
    const tracks = new Set<string>();
    const artists = new Set<string>();
    const albums = new Set<string>();
    const hours = new Array(24).fill(0);
    const counts = new Map<string, { track: Track; count: number }>();
    let totalSec = 0;
    for (const e of filteredPlayLog) {
      tracks.add(e.track.id);
      artists.add(e.track.artist.split(',')[0].trim());
      albums.add(e.track.album);
      hours[new Date(e.playedAt).getHours()] += 1;
      totalSec += e.durationListenedSec || e.track.durationSec || 0;
      const prev = counts.get(e.track.id);
      counts.set(e.track.id, { track: e.track, count: (prev?.count || 0) + 1 });
    }
    return {
      plays: filteredPlayLog.length,
      uniqueTracks: tracks.size,
      uniqueArtists: artists.size,
      uniqueAlbums: albums.size,
      minutes: Math.round(totalSec / 60),
      hours,
      mostPlayed: [...counts.values()].sort((a, b) => b.count - a.count),
    };
  }, [filteredPlayLog]);

  const renderShelfRow = (title: string, tracks: Track[], subtitle?: string) => {
    const list = filterExcl(tracks);
    if (list.length === 0) return null;
    return (
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg md:text-xl font-extrabold tracking-tight">{title}</h2>
          {subtitle && (
            <p className="text-xs" style={{ color: 'var(--am-text-muted)' }}>
              {subtitle}
            </p>
          )}
        </div>
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
          {list.map((t) => {
            const active = currentTrack?.id === t.id;
            return (
              <div
                key={t.id}
                onClick={() => playTrack(t, list)}
                className="w-[152px] md:w-[168px] shrink-0 rounded-[22px] p-2.5 border cursor-pointer group transition-all hover:-translate-y-0.5"
                style={{
                  background: active ? 'rgba(var(--am-accent-rgb), 0.14)' : 'var(--am-surface)',
                  borderColor: active ? 'var(--am-accent)' : 'var(--am-border)',
                }}
              >
                <div className="relative aspect-square rounded-2xl overflow-hidden mb-2.5 am-surface-high">
                  {t.artworkUrl ? (
                    <img src={t.artworkUrl} alt={t.title} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-extrabold am-accent-text">AM</div>
                  )}
                  <span
                    className="absolute top-2 left-2 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-black/70 text-white backdrop-blur-sm"
                  >
                    {t.quality || 'HD'} · {formatTime(t.durationSec)}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuTrack(t);
                    }}
                    className="absolute top-2 right-2 p-1 rounded-full bg-black/60 text-white opacity-90 md:opacity-0 md:group-hover:opacity-100 transition-opacity"
                    aria-label="Track options"
                  >
                    <MoreVertical className="w-3.5 h-3.5" />
                  </button>
                  <div className="absolute bottom-2 right-2 w-9 h-9 rounded-full flex items-center justify-center shadow-lg am-accent-bg opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all">
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </div>
                </div>
                <div className={`text-xs font-bold truncate ${active ? 'am-accent-text' : ''}`}>{t.title}</div>
                <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--am-text-muted)' }}>
                  {t.artist}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  const renderTrackList = (tracks: Track[]) => {
    const list = filterExcl(tracks);
    return (
      <div className="flex flex-col gap-1.5">
        {list.map((t) => {
          const active = currentTrack?.id === t.id;
          const likedNow = likedIds.has(t.id);
          return (
            <div
              key={t.id}
              onClick={() => playTrack(t, list)}
              className="flex items-center gap-3 p-2.5 rounded-2xl border cursor-pointer hover:opacity-95 transition-colors"
              style={{
                background: active ? 'rgba(var(--am-accent-rgb), 0.12)' : 'var(--am-surface)',
                borderColor: active ? 'var(--am-accent)' : 'var(--am-border)',
              }}
            >
              <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 am-surface-high flex items-center justify-center">
                {t.artworkUrl ? (
                  <img src={t.artworkUrl} alt={t.title} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                ) : (
                  <Music2 className="w-5 h-5 am-accent-text" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className={`text-sm font-semibold truncate ${active ? 'am-accent-text' : ''}`}>{t.title}</div>
                <div className="text-xs truncate" style={{ color: 'var(--am-text-muted)' }}>
                  {t.artist}
                </div>
              </div>
              <span className="hidden sm:inline text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'rgba(var(--am-accent-rgb), 0.14)', color: 'var(--am-accent)' }}>
                {t.quality || 'HD'}
              </span>
              <span className="text-xs tabular-nums" style={{ color: 'var(--am-text-muted)' }}>
                {formatTime(t.durationSec)}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleLike(t);
                }}
                className="p-2 rounded-full"
              >
                <Heart className="w-4 h-4" style={{ color: likedNow ? 'var(--am-accent)' : 'var(--am-text-muted)', fill: likedNow ? 'var(--am-accent)' : 'none' }} />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuTrack(t);
                }}
                className="p-2 rounded-full"
              >
                <MoreVertical className="w-4 h-4" style={{ color: 'var(--am-text-muted)' }} />
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  const renderSectionById = (id: HomeSectionId) => {
    if (settings.hiddenHomeSections.includes(id)) return null;
    switch (id) {
      case 'quick_picks': {
        const tiles = filterExcl([...recent, ...hindiTrending]).slice(0, 6);
        if (tiles.length === 0) return null;
        return (
          <section key={id} className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
            {tiles.map((t) => (
              <button
                key={`qp-${t.id}`}
                type="button"
                onClick={() => playTrack(t, tiles)}
                className="flex items-center gap-2.5 rounded-2xl overflow-hidden border text-left transition-all hover:opacity-95"
                style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}
              >
                <div className="w-14 h-14 shrink-0 am-surface-high">
                  {t.artworkUrl ? <img src={t.artworkUrl} alt="" className="w-full h-full object-cover" /> : null}
                </div>
                <div className="min-w-0 pr-2">
                  <div className="text-xs font-bold truncate">{t.title}</div>
                  <div className="text-[10px] truncate" style={{ color: 'var(--am-text-muted)' }}>{t.artist}</div>
                </div>
              </button>
            ))}
          </section>
        );
      }
      case 'recently_played':
        return <div key={id}>{renderShelfRow('Jump Back In', recent, 'Your recent listens')}</div>;
      case 'heavy_rotation':
        return <div key={id}>{renderShelfRow('Heavy Rotation', heavyRotation, 'Most replayed tracks')}</div>;
      case 'hindi_trending':
        return <div key={id}>{renderShelfRow('Trending Bollywood', hindiTrending, 'Full-length 320kbps Hindi songs')}</div>;
      case 'punjabi_hits':
        return <div key={id}>{renderShelfRow('Punjabi Beats', punjabiHits, 'Diljit, Karan Aujla & anthems')}</div>;
      case 'lofi_night':
        return <div key={id}>{renderShelfRow('Late Night Lofi', lofiNight, 'Relaxing romantic mixes')}</div>;
      case 'indie_fresh':
        return <div key={id}>{renderShelfRow('Fresh Indie Finds', indieFresh, 'Full independent streams')}</div>;
      case 'top_artists':
        if (topArtistsDerived.length === 0) return null;
        return (
          <section key={id} className="flex flex-col gap-3">
            <h2 className="text-lg md:text-xl font-extrabold tracking-tight">Top Artists</h2>
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {topArtistsDerived.map((a) => (
                <button
                  key={a.name}
                  type="button"
                  onClick={() => setDetailTarget({ type: 'artist', name: a.name })}
                  className="w-28 shrink-0 flex flex-col items-center gap-2 text-center group"
                >
                  <div className="w-24 h-24 rounded-full overflow-hidden am-surface-high border-2 transition-transform group-hover:scale-105" style={{ borderColor: 'var(--am-border-strong)' }}>
                    {a.art ? <img src={a.art} alt={a.name} className="w-full h-full object-cover" /> : null}
                  </div>
                  <span className="text-xs font-semibold truncate w-full">{a.name}</span>
                </button>
              ))}
            </div>
          </section>
        );
      case 'albums_rotation':
        if (albumsDerived.length === 0) return null;
        return (
          <section key={id} className="flex flex-col gap-3">
            <h2 className="text-lg md:text-xl font-extrabold tracking-tight">Albums in Rotation</h2>
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {albumsDerived.map((al) => (
                <button
                  key={al.title}
                  type="button"
                  onClick={() => setDetailTarget({ type: 'album', title: al.title, artist: al.artist })}
                  className="w-36 shrink-0 text-left rounded-2xl p-2 border hover:opacity-95"
                  style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}
                >
                  <div className="aspect-square rounded-xl overflow-hidden mb-2 am-surface-high">
                    {al.art ? <img src={al.art} alt={al.title} className="w-full h-full object-cover" /> : null}
                  </div>
                  <div className="text-xs font-bold truncate">{al.title}</div>
                  <div className="text-[10px] truncate" style={{ color: 'var(--am-text-muted)' }}>{al.artist}</div>
                </button>
              ))}
            </div>
          </section>
        );
      default:
        return null;
    }
  };

  return (
    <div
      className="h-full flex flex-col overflow-hidden relative"
      style={{ background: 'var(--am-bg)', color: 'var(--am-text)' }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        handleLocalFiles(e.dataTransfer.files);
      }}
    >
      {/* Hidden audio element */}
      <audio
        ref={audioRef}
        crossOrigin="anonymous"
        preload="auto"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setCurrentTime(el.currentTime);
          if (currentTrack && loggedTrackRef.current !== currentTrack.id && (el.currentTime >= 20 || (el.duration > 0 && el.currentTime / el.duration >= 0.45))) {
            loggedTrackRef.current = currentTrack.id;
            setPlayLog((prev) => [
              { track: currentTrack, playedAt: Date.now(), durationListenedSec: Math.round(el.duration || currentTrack.durationSec || 180) },
              ...prev,
            ]);
          }
        }}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || currentTrack?.durationSec || 0)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          if (repeatMode === 'one' && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => {});
          } else {
            handleNext();
          }
        }}
      />

      {/* Hidden pickers */}
      <input
        ref={localInputRef}
        type="file"
        accept="audio/*,.flac,.mp3,.wav,.m4a,.ogg"
        multiple
        className="hidden"
        onChange={(e) => {
          handleLocalFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={importPlRef}
        type="file"
        accept=".m3u,.json,.csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          f.text().then((txt) => {
            try {
              const parsed = JSON.parse(txt) as { name?: string; tracks?: Track[] };
              if (Array.isArray(parsed.tracks)) {
                setPlaylists((prev) => [
                  {
                    id: `pl_${Date.now()}`,
                    name: parsed.name || f.name.replace(/\.[^.]+$/, ''),
                    trackIds: parsed.tracks!.map((t) => t.id),
                    tracks: parsed.tracks,
                    source: 'imported',
                    createdAt: Date.now(),
                  },
                  ...prev,
                ]);
                showToast('Playlist imported!');
              }
            } catch {
              showToast('Upload a JSON playlist exported from AshharMusic.');
            }
          });
          e.target.value = '';
        }}
      />

      {/* AM → AshharMusic Splash Intro */}
      {showSplash && (
        <div
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 am-splash-overlay"
          style={{ background: 'radial-gradient(circle at 50% 42%, rgba(30,215,96,0.22), #070709 62%)' }}
        >
          <div className="w-24 h-24 rounded-full flex items-center justify-center font-black text-3xl shadow-[0_0_55px_rgba(30,215,96,0.5)] am-splash-mark am-accent-bg">
            AM
          </div>
          <div className="text-2xl font-extrabold text-white am-splash-wordmark">AshharMusic</div>
        </div>
      )}

      {/* Drag & drop overlay */}
      {dragOver && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 border-4 border-dashed m-4 rounded-[32px]" style={{ borderColor: 'var(--am-accent)' }}>
          <div className="text-center">
            <Upload className="w-12 h-12 mx-auto mb-2 am-accent-text" />
            <div className="text-xl font-extrabold text-white">Drop FLAC / MP3 / WAV files to play</div>
          </div>
        </div>
      )}

      {/* Main Split Shell */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <DesktopSideRail
          activeView={view}
          liquidGlass={settings.liquidGlass}
          jamConnected={jamConnected}
          unreadDms={unreadDms}
          onSelectView={handleSelectView}
          onOpenJam={() => setJamOpen(true)}
          onOpenWrapped={() => setWrappedOpen(true)}
          onOpenInstall={() => setInstallOpen(true)}
          onOpenAccount={() => {
            setAccountInitTab('account');
            setAccountOpen(true);
          }}
          userLabel={account.signedIn ? account.name : settings.jamUsername ? `@${settings.jamUsername}` : ''}
          isPro={subscription.active}
        />

        <main ref={mainScrollRef} className="flex-1 overflow-y-auto min-w-0" style={{ paddingTop: 'var(--safe-top)' }}>
          {/* Mobile / Tablet Top Header */}
          <header className="sticky top-0 z-20 flex items-center justify-between gap-2 px-4 py-3 md:px-8 border-b backdrop-blur-xl" style={{ background: 'var(--am-glass-bg)', borderColor: 'var(--am-border)' }}>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="md:hidden w-9 h-9 rounded-full flex items-center justify-center font-black text-xs shrink-0 am-accent-bg">AM</div>
              <div className="min-w-0">
                <div className="font-extrabold text-base md:text-lg leading-tight truncate">
                  {view === 'feed'
                    ? 'AshharMusic'
                    : view === 'search'
                      ? 'Search'
                      : view === 'library'
                        ? 'Your Library'
                        : view === 'stats'
                          ? 'Listening Stats'
                          : 'Settings'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setJamOpen(true)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                  jamConnected ? 'am-rainbow-btn text-white' : ''
                }`}
                style={jamConnected ? undefined : { background: 'var(--am-surface-high)', border: '1px solid var(--am-border)' }}
              >
                <Radio className="w-3.5 h-3.5" />
                <span>Jam</span>
                {unreadDms > 0 && <span className="px-1 rounded-full bg-white text-black text-[9px]">{unreadDms}</span>}
              </button>
              <button
                type="button"
                onClick={() => setWrappedOpen(true)}
                className="p-2 rounded-full border md:hidden"
                style={{ background: 'var(--am-surface-high)', borderColor: 'var(--am-border)' }}
                aria-label="Wrapped"
              >
                <Sparkles className="w-4 h-4 am-accent-text" />
              </button>
              <button
                type="button"
                onClick={() => setInboxOpen(true)}
                className="relative p-2 rounded-full border"
                style={{ background: 'var(--am-surface-high)', borderColor: 'var(--am-border)' }}
                aria-label="Notification Inbox"
              >
                <Bell className="w-4 h-4" />
                {notifications.some((n) => !n.read) && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full" style={{ background: 'var(--am-accent)' }} />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleSelectView('settings')}
                className="p-2 rounded-full border md:hidden"
                style={{ background: 'var(--am-surface-high)', borderColor: 'var(--am-border)' }}
                aria-label="Settings"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setInstallOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border"
                style={{ background: 'var(--am-surface-high)', borderColor: 'var(--am-border)' }}
              >
                <Download className="w-3.5 h-3.5 am-accent-text" /> Install
              </button>
              <button
                type="button"
                onClick={() => {
                  setAccountInitTab('account');
                  setAccountOpen(true);
                }}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold border"
                style={{ background: 'rgba(var(--am-accent-rgb), 0.16)', borderColor: 'rgba(var(--am-accent-rgb), 0.45)', color: 'var(--am-accent)' }}
                title="Account & Pro"
              >
                {account.signedIn ? account.name.slice(0, 2).toUpperCase() : <Crown className="w-4 h-4" />}
              </button>
            </div>
          </header>

          {/* Offline Mode Banner */}
          {!isOnline && (
            <div className="mx-4 md:mx-8 mt-3 px-4 py-2.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 text-amber-200 text-xs flex items-center gap-2">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>You&apos;re offline — cached app shell &amp; local MP3/FLAC files still work.</span>
            </div>
          )}

          {/* FEED VIEW */}
          {view === 'feed' && (
            <div className="max-w-6xl mx-auto px-4 md:px-8 py-5 pb-44 md:pb-14 flex flex-col gap-6">
              {/* Mood Chips */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {MOOD_CHIPS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveMood(c.id)}
                    className="px-4 py-1.5 rounded-full text-xs font-bold shrink-0 border transition-all"
                    style={
                      activeMood === c.id
                        ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)', borderColor: 'var(--am-accent)' }
                        : { background: 'var(--am-surface)', borderColor: 'var(--am-border)', color: 'var(--am-text)' }
                    }
                  >
                    {c.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={refreshFeed}
                  className="ml-auto p-2 rounded-full border shrink-0"
                  style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}
                  title="Refresh Feed"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${feedLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {activeMood !== 'all' ? (
                <section className="flex flex-col gap-3">
                  <h2 className="text-xl font-extrabold">{MOOD_CHIPS.find((m) => m.id === activeMood)?.label} Picks</h2>
                  {renderTrackList(moodTracks)}
                </section>
              ) : feedLoading && hindiTrending.length === 0 ? (
                <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading music feed">
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div key={i} className="h-14 rounded-2xl animate-pulse" style={{ background: 'var(--am-surface-high)' }} />
                    ))}
                  </div>
                  {[0, 1].map((row) => (
                    <div key={row} className="flex gap-3 overflow-hidden">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="w-[152px] md:w-[168px] shrink-0 rounded-[22px] p-2.5 border" style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}>
                          <div className="aspect-square rounded-2xl animate-pulse mb-2.5" style={{ background: 'var(--am-surface-high)' }} />
                          <div className="h-3 w-3/4 rounded animate-pulse mb-1.5" style={{ background: 'var(--am-surface-high)' }} />
                          <div className="h-2.5 w-1/2 rounded animate-pulse" style={{ background: 'var(--am-surface-highest)' }} />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ) : feedError ? (
                <div className="p-8 rounded-[28px] border text-center flex flex-col items-center gap-3" style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}>
                  <p className="text-sm font-semibold">Couldn&apos;t load the music catalog right now.</p>
                  <p className="text-xs" style={{ color: 'var(--am-text-muted)' }}>Check your connection or play your local MP3/FLAC files offline.</p>
                  <button
                    type="button"
                    onClick={refreshFeed}
                    className="px-5 py-2.5 rounded-full text-xs font-bold am-accent-bg flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Try Again
                  </button>
                </div>
              ) : (
                settings.homeSectionOrder.map((secId) => renderSectionById(secId))
              )}

              {/* Compact Local Audio & iOS Install CTA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => localInputRef.current?.click()}
                  className="p-4 rounded-[24px] border flex items-center gap-3 text-left hover:opacity-95"
                  style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}
                >
                  <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'rgba(var(--am-accent-rgb), 0.16)', color: 'var(--am-accent)' }}>
                    <FolderOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold">Play Local FLAC / MP3</div>
                    <div className="text-[11px]" style={{ color: 'var(--am-text-muted)' }}>Drag &amp; drop files anywhere or click here</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setInstallOpen(true)}
                  className="p-4 rounded-[24px] border flex items-center gap-3 text-left hover:opacity-95"
                  style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}
                >
                  <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'rgba(var(--am-accent-rgb), 0.16)', color: 'var(--am-accent)' }}>
                    <Download className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold">Install Desktop &amp; iOS App</div>
                    <div className="text-[11px]" style={{ color: 'var(--am-text-muted)' }}>Safari Add to Home Screen &amp; PC app</div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* SEARCH VIEW */}
          {view === 'search' && (
            <div className="max-w-5xl mx-auto px-4 md:px-8 py-5 pb-44 md:pb-14 flex flex-col gap-5">
              <div className="flex items-center gap-3 px-4 py-3.5 rounded-[22px] border" style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border-strong)' }}>
                <Search className="w-5 h-5 shrink-0 am-accent-text" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search songs, artists, albums, Bollywood, Punjabi, lofi…"
                  autoFocus
                  className="flex-1 bg-transparent text-sm md:text-base outline-none"
                />
                {searchQuery && (
                  <button type="button" onClick={() => setSearchQuery('')} className="p-1 rounded-full hover:bg-white/10">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {searchQuery.trim() ? (
                <>
                  <div className="flex gap-2">
                    {(['all', 'songs', 'indie'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setSearchTab(t)}
                        className="px-4 py-1.5 rounded-full text-xs font-bold capitalize border"
                        style={
                          searchTab === t
                            ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)', borderColor: 'var(--am-accent)' }
                            : { background: 'var(--am-surface)', borderColor: 'var(--am-border)' }
                        }
                      >
                        {t === 'all' ? 'All Results' : t === 'songs' ? `Full Catalog (${primaryResults.length})` : `Indie (${indieResults.length})`}
                      </button>
                    ))}
                  </div>
                  {searchLoading ? (
                    <div className="flex flex-col gap-2" aria-busy="true" aria-label="Searching songs">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="flex items-center gap-3 p-2.5 rounded-2xl border" style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}>
                          <div className="w-12 h-12 rounded-xl animate-pulse shrink-0" style={{ background: 'var(--am-surface-high)' }} />
                          <div className="flex-1 flex flex-col gap-1.5">
                            <div className="h-3.5 w-2/3 rounded animate-pulse" style={{ background: 'var(--am-surface-high)' }} />
                            <div className="h-2.5 w-1/3 rounded animate-pulse" style={{ background: 'var(--am-surface-highest)' }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <>
                      {(searchTab === 'all' || searchTab === 'songs') && primaryResults.length > 0 && (
                        <section className="flex flex-col gap-2.5">
                          <h3 className="text-sm font-bold uppercase tracking-wider am-accent-text">Full-Length Songs (up to 320kbps)</h3>
                          {renderTrackList(primaryResults)}
                        </section>
                      )}
                      {(searchTab === 'all' || searchTab === 'indie') && indieResults.length > 0 && (
                        <section className="flex flex-col gap-2.5 mt-2">
                          <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-400">Independent Full Streams</h3>
                          {renderTrackList(indieResults)}
                        </section>
                      )}
                    </>
                  )}
                </>
              ) : (
                <>
                  {recentSearches.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--am-text-muted)' }}>Recent Searches</span>
                        <button type="button" onClick={() => setRecentSearches([])} className="text-xs hover:underline" style={{ color: 'var(--am-text-muted)' }}>Clear</button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {recentSearches.map((rs) => (
                          <button
                            key={rs}
                            type="button"
                            onClick={() => setSearchQuery(rs)}
                            className="px-3.5 py-1.5 rounded-full text-xs border flex items-center gap-1.5"
                            style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}
                          >
                            <Clock className="w-3 h-3" style={{ color: 'var(--am-text-muted)' }} /> {rs}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <h2 className="text-lg font-extrabold mb-3">Browse Genres &amp; Moods</h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                      {GENRE_CARDS.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setSearchQuery(g.query)}
                          className="h-24 rounded-[22px] p-4 text-left flex items-end font-extrabold text-sm text-white shadow-lg transition-transform hover:scale-[1.03]"
                          style={{ background: `linear-gradient(135deg, ${g.from}, ${g.to})` }}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* LIBRARY VIEW */}
          {view === 'library' && (
            <div className="max-w-5xl mx-auto px-4 md:px-8 py-5 pb-44 md:pb-14 flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-2 overflow-x-auto no-scrollbar">
                  {(['all', 'liked', 'local', 'pinned'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setLibFilter(f)}
                      className="px-4 py-1.5 rounded-full text-xs font-bold capitalize border"
                      style={
                        libFilter === f
                          ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)', borderColor: 'var(--am-accent)' }
                          : { background: 'var(--am-surface)', borderColor: 'var(--am-border)' }
                      }
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => importPlRef.current?.click()}
                    className="px-3.5 py-2 rounded-full text-xs font-semibold border flex items-center gap-1.5"
                    style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}
                  >
                    <Upload className="w-3.5 h-3.5" /> Import
                  </button>
                  <button
                    type="button"
                    onClick={() => localInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-full text-xs font-bold am-accent-bg flex items-center gap-1.5"
                  >
                    <FolderOpen className="w-3.5 h-3.5" /> Add Local Files
                  </button>
                </div>
              </div>

              {/* Create playlist */}
              <div className="flex gap-2">
                <input
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  placeholder="Create a new playlist…"
                  className="flex-1 rounded-2xl px-4 py-2.5 text-sm border outline-none"
                  style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newPlaylistName.trim()) return;
                    setPlaylists((prev) => [
                      { id: `pl_${Date.now()}`, name: newPlaylistName.trim(), trackIds: [], tracks: [], pinned: false, source: 'user', createdAt: Date.now() },
                      ...prev,
                    ]);
                    setNewPlaylistName('');
                    showToast('Playlist created!');
                  }}
                  className="px-4 rounded-2xl text-xs font-bold am-accent-bg flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" /> Create
                </button>
              </div>

              {/* Liked Songs hero card */}
              {(libFilter === 'all' || libFilter === 'liked') && (
                <section className="flex flex-col gap-3">
                  <div className="flex items-center justify-between p-4 rounded-[24px] border" style={{ background: 'linear-gradient(135deg, rgba(var(--am-accent-rgb), 0.2), var(--am-surface))', borderColor: 'var(--am-border)' }}>
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl flex items-center justify-center am-accent-bg">
                        <Heart className="w-6 h-6 fill-current" />
                      </div>
                      <div>
                        <div className="font-extrabold text-base">Liked Songs</div>
                        <div className="text-xs" style={{ color: 'var(--am-text-muted)' }}>{liked.length} tracks</div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {liked.length > 0 && (
                        <>
                          <button type="button" onClick={() => exportPlaylistM3U('Liked_Songs', liked)} className="px-3 py-1.5 rounded-full text-[11px] border" style={{ borderColor: 'var(--am-border)' }}>M3U</button>
                          <button type="button" onClick={() => exportPlaylistCSV('Liked_Songs', liked)} className="px-3 py-1.5 rounded-full text-[11px] border" style={{ borderColor: 'var(--am-border)' }}>CSV</button>
                          <button type="button" onClick={() => playTrack(liked[0], liked)} className="px-4 py-1.5 rounded-full text-xs font-bold am-accent-bg flex items-center gap-1"><Play className="w-3.5 h-3.5 fill-current" /> Play</button>
                        </>
                      )}
                    </div>
                  </div>
                  {liked.length > 0 && renderTrackList(liked)}
                </section>
              )}

              {/* Playlists */}
              {(libFilter === 'all' || libFilter === 'pinned') && (
                <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {playlists
                    .filter((p) => libFilter === 'all' || p.pinned)
                    .map((p) => (
                      <div
                        key={p.id}
                        onClick={() => setDetailTarget({ type: 'playlist', id: p.id })}
                        className="p-4 rounded-[22px] border cursor-pointer flex items-center justify-between gap-2 hover:opacity-95"
                        style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-sm truncate flex items-center gap-1.5">
                            {p.pinned && <Pin className="w-3.5 h-3.5 am-accent-text shrink-0" />}
                            {p.name}
                          </div>
                          <div className="text-xs mt-0.5" style={{ color: 'var(--am-text-muted)' }}>
                            {(p.tracks || []).length} songs
                          </div>
                        </div>
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setPlaylists((prev) => prev.map((x) => (x.id === p.id ? { ...x, pinned: !x.pinned } : x)))}
                            className="p-1.5 rounded-full hover:bg-white/10"
                            title="Pin"
                          >
                            <Pin className="w-3.5 h-3.5" style={{ color: p.pinned ? 'var(--am-accent)' : 'var(--am-text-muted)' }} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPlaylists((prev) => prev.filter((x) => x.id !== p.id))}
                            className="p-1.5 rounded-full hover:bg-red-500/15 text-red-400"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                </section>
              )}

              {/* Local Files */}
              {(libFilter === 'all' || libFilter === 'local') && localTracks.length > 0 && (
                <section className="flex flex-col gap-2.5">
                  <h2 className="text-lg font-extrabold">Local Files ({localTracks.length})</h2>
                  {renderTrackList(localTracks)}
                </section>
              )}
            </div>
          )}

          {/* STATS & HISTORY VIEW */}
          {view === 'stats' && (
            <div className="max-w-5xl mx-auto px-4 md:px-8 py-5 pb-44 md:pb-14 flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  {(['today', '7d', '30d', 'all'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setStatsRange(r)}
                      className="px-3.5 py-1.5 rounded-full text-xs font-bold uppercase border"
                      style={
                        statsRange === r
                          ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)', borderColor: 'var(--am-accent)' }
                          : { background: 'var(--am-surface)', borderColor: 'var(--am-border)' }
                      }
                    >
                      {r === 'all' ? 'All Time' : r}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setWrappedOpen(true)}
                  className="px-4 py-2 rounded-full text-xs font-bold am-rainbow-btn text-white flex items-center gap-1.5 shadow-lg"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Open Wrapped Story
                </button>
              </div>

              {/* Hero Stats Card */}
              <div className="rounded-[28px] p-6 border grid grid-cols-2 md:grid-cols-5 gap-4" style={{ background: 'linear-gradient(135deg, rgba(var(--am-accent-rgb), 0.16), var(--am-surface))', borderColor: 'var(--am-border)' }}>
                {[
                  ['Plays', statsSummary.plays],
                  ['Minutes', statsSummary.minutes],
                  ['Tracks', statsSummary.uniqueTracks],
                  ['Artists', statsSummary.uniqueArtists],
                  ['Albums', statsSummary.uniqueAlbums],
                ].map(([label, val]) => (
                  <div key={String(label)}>
                    <div className="text-3xl font-extrabold tabular-nums am-accent-text">{val}</div>
                    <div className="text-xs font-semibold mt-0.5" style={{ color: 'var(--am-text-muted)' }}>{label}</div>
                  </div>
                ))}
              </div>

              {/* 24-hour Activity Chart */}
              <div className="rounded-[24px] p-5 border" style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}>
                <div className="text-sm font-bold mb-3">24-Hour Listening Activity</div>
                <div className="flex items-end gap-1 h-28">
                  {statsSummary.hours.map((cnt, h) => {
                    const max = Math.max(1, ...statsSummary.hours);
                    const pct = Math.max(8, Math.round((cnt / max) * 100));
                    return (
                      <div key={h} className="flex-1 flex flex-col items-center gap-1 h-full justify-end" title={`${h}:00 — ${cnt} plays`}>
                        <div
                          className="w-full rounded-t-md transition-all"
                          style={{ height: `${pct}%`, background: cnt > 0 ? 'var(--am-accent)' : 'rgba(154,166,160,0.16)' }}
                        />
                        {h % 6 === 0 && <span className="text-[9px]" style={{ color: 'var(--am-text-muted)' }}>{h}h</span>}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sort toggle + history list */}
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold">{statsSort === 'recent' ? 'Play History' : 'Most Played'}</h2>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStatsSort('recent')}
                    className="px-3 py-1 rounded-full text-xs font-bold"
                    style={statsSort === 'recent' ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' } : { background: 'var(--am-surface-high)', color: 'var(--am-text-muted)' }}
                  >
                    Recent
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatsSort('most')}
                    className="px-3 py-1 rounded-full text-xs font-bold"
                    style={statsSort === 'most' ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' } : { background: 'var(--am-surface-high)', color: 'var(--am-text-muted)' }}
                  >
                    Most Played
                  </button>
                </div>
              </div>

              {filteredPlayLog.length === 0 ? (
                <div className="p-8 text-center text-sm rounded-[24px] border" style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)', color: 'var(--am-text-muted)' }}>
                  Play any song for 20+ seconds and your real stats, charts, and Wrapped story will appear here!
                </div>
              ) : statsSort === 'most' ? (
                renderTrackList(statsSummary.mostPlayed.map((x) => x.track))
              ) : (
                <div className="flex flex-col gap-2">
                  {filteredPlayLog.slice(0, 60).map((entry, idx) => {
                    const day = formatDayLabel(entry.playedAt);
                    const prevDay = idx > 0 ? formatDayLabel(filteredPlayLog[idx - 1].playedAt) : '';
                    return (
                      <div key={`${entry.track.id}-${entry.playedAt}`}>
                        {day !== prevDay && (
                          <div className="text-[11px] font-bold uppercase tracking-wider mt-3 mb-1.5 px-1 am-accent-text">{day}</div>
                        )}
                        <div
                          onClick={() => playTrack(entry.track)}
                          className="flex items-center gap-3 p-2.5 rounded-2xl border cursor-pointer"
                          style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}
                        >
                          <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 am-surface-high">
                            {entry.track.artworkUrl ? <img src={entry.track.artworkUrl} alt="" className="w-full h-full object-cover" /> : null}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold truncate">{entry.track.title}</div>
                            <div className="text-xs truncate" style={{ color: 'var(--am-text-muted)' }}>{entry.track.artist}</div>
                          </div>
                          <span className="text-[11px] tabular-nums" style={{ color: 'var(--am-text-muted)' }}>
                            {new Date(entry.playedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SETTINGS VIEW */}
          {view === 'settings' && (
            <SettingsView
              settings={settings}
              account={account}
              subscription={subscription}
              likedTracks={liked}
              playlists={playlists}
              playLog={playLog}
              onUpdateSettings={updateSettings}
              onImportBackup={(txt) => {
                try {
                  const data = JSON.parse(txt) as { settings?: Partial<AppSettings>; liked?: Track[]; playlists?: Playlist[]; playLog?: PlayLogEntry[] };
                  if (data.settings) setSettings((prev) => ({ ...prev, ...data.settings }));
                  if (Array.isArray(data.liked)) setLiked(data.liked);
                  if (Array.isArray(data.playlists)) setPlaylists(data.playlists);
                  if (Array.isArray(data.playLog)) setPlayLog(data.playLog);
                  showToast('Backup restored successfully!');
                } catch {
                  showToast('Invalid backup JSON file.');
                }
              }}
              onClearHistory={() => {
                setPlayLog([]);
                showToast('Play history cleared.');
              }}
              onOpenAccount={(t = 'account') => {
                setAccountInitTab(t);
                setAccountOpen(true);
              }}
              onOpenEq={() => setEqOpen(true)}
              onOpenInstall={() => setInstallOpen(true)}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Persistent Player Dock & Mobile Nav */}
      <MiniPlayer
        track={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        muted={muted}
        shuffle={shuffle}
        repeatMode={repeatMode}
        liked={currentTrack ? likedIds.has(currentTrack.id) : false}
        liquidGlass={settings.liquidGlass}
        miniLyricText={miniLyricText}
        showMiniLyrics={settings.showMiniLyrics}
        jamConnected={jamConnected}
        onTogglePlay={togglePlay}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={handleSeek}
        onVolumeChange={(v) => {
          setVolume(v);
          if (v > 0 && muted) setMuted(false);
        }}
        onToggleMute={() => setMuted((v) => !v)}
        onToggleShuffle={() => setShuffle((v) => !v)}
        onCycleRepeat={() => setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))}
        onToggleLike={() => currentTrack && toggleLike(currentTrack)}
        onExpand={(tab = 'art') => {
          setFullPlayerTab(tab);
          setFullPlayerOpen(true);
        }}
        onOpenEq={() => setEqOpen(true)}
        onOpenJam={() => setJamOpen(true)}
      />
      <MobileBottomNav activeView={view} liquidGlass={settings.liquidGlass} onSelectView={handleSelectView} />

      <NotificationInbox
        open={inboxOpen}
        items={notifications}
        onClose={() => setInboxOpen(false)}
        onMarkAllRead={() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))}
        onClearAll={() => setNotifications([])}
      />

      {/* Overlays & Modals */}
      <DetailOverlay
        target={detailTarget}
        playlists={playlists}
        likedIds={likedIds}
        currentTrackId={currentTrack?.id}
        qualityPref={settings.streamingQualityPref}
        onClose={() => setDetailTarget(null)}
        onPlayTrack={playTrack}
        onToggleLike={toggleLike}
        onOpenMenu={setMenuTrack}
        onRemoveFromPlaylist={(plId, trackId) =>
          setPlaylists((prev) =>
            prev.map((p) => (p.id === plId ? { ...p, trackIds: p.trackIds.filter((x) => x !== trackId), tracks: (p.tracks || []).filter((t) => t.id !== trackId) } : p)),
          )
        }
      />

      <FullPlayerModal
        open={fullPlayerOpen}
        initialTab={fullPlayerTab}
        track={currentTrack}
        queue={queue}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        shuffle={shuffle}
        repeatMode={repeatMode}
        liked={currentTrack ? likedIds.has(currentTrack.id) : false}
        lyrics={lyrics}
        plainLyrics={plainLyrics}
        lyricsLoading={lyricsLoading}
        sleepMinutesLeft={sleepMinutesLeft}
        settings={settings}
        onClose={() => setFullPlayerOpen(false)}
        onTogglePlay={togglePlay}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={handleSeek}
        onToggleShuffle={() => setShuffle((v) => !v)}
        onCycleRepeat={() => setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))}
        onToggleLike={() => currentTrack && toggleLike(currentTrack)}
        onPlayFromQueue={(t) => playTrack(t, queue)}
        onMoveQueueItem={(idx, dir) => {
          setQueue((prev) => {
            const nextIdx = idx + dir;
            if (nextIdx < 0 || nextIdx >= prev.length) return prev;
            const copy = [...prev];
            [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
            return copy;
          });
        }}
        onRemoveQueueItem={(idx) => setQueue((prev) => prev.filter((_, i) => i !== idx))}
        onClearQueue={() => setQueue(currentTrack ? [currentTrack] : [])}
        onOpenEq={() => setEqOpen(true)}
        onOpenShare={() => setShareOpen(true)}
        onOpenJam={() => setJamOpen(true)}
        onOpenTrackMenu={() => currentTrack && setMenuTrack(currentTrack)}
        onUpdateSettings={updateSettings}
        onSetSleepTimer={(m) => {
          setSleepEndMs(m ? Date.now() + m * 60000 : null);
          showToast(m ? `Sleep timer set for ${m} min.` : 'Sleep timer turned off.');
        }}
      />

      <EqualizerModal
        open={eqOpen}
        enabled={settings.eqEnabled}
        presetName={settings.eqPresetName}
        gainsDb={settings.eqGainsDb}
        userPresets={settings.userEqPresets}
        onClose={() => setEqOpen(false)}
        onChangeEnabled={(eqEnabled) => updateSettings({ eqEnabled })}
        onSelectPreset={(eqPresetName, gainsDb) => updateSettings({ eqPresetName, eqGainsDb: [...gainsDb] })}
        onChangeBand={(idx, g) => {
          const next = [...settings.eqGainsDb];
          next[idx] = g;
          updateSettings({ eqPresetName: 'Custom', eqGainsDb: next });
        }}
        onSaveUserPreset={(name) => {
          updateSettings({
            eqPresetName: name,
            userEqPresets: [...settings.userEqPresets.filter((p) => p.name !== name), { name, gainsDb: [...settings.eqGainsDb] }],
          });
          showToast(`Saved EQ preset "${name}"`);
        }}
        onDeleteUserPreset={(name) => updateSettings({ userEqPresets: settings.userEqPresets.filter((p) => p.name !== name) })}
      />

      <ShareCardModal
        open={shareOpen}
        track={currentTrack}
        lyrics={lyrics}
        plainLyrics={plainLyrics}
        onClose={() => setShareOpen(false)}
      />

      <WrappedModal open={wrappedOpen} playLog={playLog} onClose={() => setWrappedOpen(false)} />

      <AccountProModal
        open={accountOpen}
        initialTab={accountInitTab}
        initialPlan={accountInitPlan}
        account={account}
        subscription={subscription}
        subscriberId={subscriberId}
        onClose={() => setAccountOpen(false)}
        onAccountChange={setAccount}
        onSubscriptionChange={setSubscription}
        onToast={showToast}
      />

      <JamModal
        open={jamOpen}
        myUsername={settings.jamUsername}
        myDisplayName={settings.jamDisplayName || account.name || 'Listener'}
        serverWsUrl={settings.jamServerWs}
        subscription={subscription}
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        currentTimeSec={currentTime}
        onClose={() => setJamOpen(false)}
        onSaveProfile={(u, d) => updateSettings({ jamUsername: u, jamDisplayName: d })}
        onOpenJamPass={() => {
          setJamOpen(false);
          setAccountInitTab('plans');
          setAccountInitPlan(PLAN_JAM_3H);
          setAccountOpen(true);
        }}
        onPlaybackToggle={togglePlay}
        onPlaybackPrev={handlePrev}
        onPlaybackNext={handleNext}
        onRemoteTrackSync={handleRemoteTrackSync}
        onToast={showToast}
        onConnectionChange={(conn, unread) => {
          setJamConnected(conn);
          setUnreadDms(unread);
        }}
      />

      <TrackContextMenu
        track={menuTrack}
        liked={menuTrack ? likedIds.has(menuTrack.id) : false}
        playlists={playlists}
        onClose={() => setMenuTrack(null)}
        onPlayNow={(t) => playTrack(t)}
        onPlayNext={(t) => {
          setQueue((prev) => {
            const idx = currentTrack ? prev.findIndex((x) => x.id === currentTrack.id) : -1;
            const copy = prev.filter((x) => x.id !== t.id);
            copy.splice(Math.max(0, idx + 1), 0, t);
            return copy;
          });
          showToast(`Playing next: ${t.title}`);
        }}
        onAddToQueue={(t) => {
          setQueue((prev) => [...prev.filter((x) => x.id !== t.id), t]);
          showToast(`Added to queue: ${t.title}`);
        }}
        onToggleLike={toggleLike}
        onAddToPlaylist={(plId, t) => {
          setPlaylists((prev) =>
            prev.map((p) => {
              if (p.id !== plId) return p;
              const existing = p.tracks || [];
              if (existing.some((x) => x.id === t.id)) return p;
              return { ...p, trackIds: [...p.trackIds, t.id], tracks: [...existing, t] };
            }),
          );
          showToast('Added to playlist!');
        }}
        onCreatePlaylistWithTrack={(name, t) => {
          setPlaylists((prev) => [
            { id: `pl_${Date.now()}`, name, trackIds: [t.id], tracks: [t], source: 'user', createdAt: Date.now() },
            ...prev,
          ]);
          showToast(`Created "${name}"`);
        }}
        onShare={(t) => {
          setCurrentTrack(t);
          setShareOpen(true);
        }}
        onOpenArtist={(name) => setDetailTarget({ type: 'artist', name })}
        onOpenAlbum={(title, artist) => setDetailTarget({ type: 'album', title, artist })}
        onExclude={(t) => {
          updateSettings({ excludedTrackIds: [...new Set([...settings.excludedTrackIds, t.id])] });
          showToast(`Hidden "${t.title}"`);
        }}
      />

      <InstallSheet
        open={installOpen}
        canInstall={Boolean(deferredPrompt)}
        onClose={() => setInstallOpen(false)}
        onInstall={async () => {
          if (!deferredPrompt) return;
          await deferredPrompt.prompt();
          setDeferredPrompt(null);
          setInstallOpen(false);
        }}
      />

      {/* Toast */}
      {toastMsg && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-[95] px-4 py-2.5 rounded-full text-xs font-bold shadow-2xl border backdrop-blur-md"
          style={{
            bottom: 'calc(var(--safe-bottom) + 148px)',
            background: 'rgba(12,12,16,0.92)',
            borderColor: 'var(--am-accent)',
            color: '#fff',
          }}
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
