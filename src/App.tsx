import { DragEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FolderOpen,
  Heart,
  Home,
  Library,
  ListMusic,
  Mic2,
  Music2,
  Pause,
  Play,
  Plus,
  Search,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { LyricLine, Playlist, RepeatMode, Track, ViewId } from './types';
import {
  fetchHomeShelves,
  fetchLyrics,
  formatTime,
  searchAllMusic,
} from './lib/musicApi';
import {
  loadLikedTracks,
  loadPlaylists,
  loadRecentTracks,
  loadVolume,
  saveLikedTracks,
  savePlaylists,
  saveRecentTracks,
  saveVolume,
} from './lib/storage';
import { PlayerBar } from './components/PlayerBar';
import { LyricsView } from './components/LyricsView';
import { InstallSheet } from './components/InstallSheet';
import { ShareCardModal } from './components/ShareCardModal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const MOOD_CHIPS = ['Hindi Lofi', 'Punjabi', 'Arijit Singh', 'Chill Beats', 'Hip Hop', 'Electronic', 'Acoustic'];

export default function App() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [view, setView] = useState<ViewId>(() => {
    const p = new URLSearchParams(window.location.search).get('view');
    if (p === 'search' || p === 'library' || p === 'local' || p === 'lyrics' || p === 'install') return p;
    return 'home';
  });
  const [showSplash, setShowSplash] = useState(true);
  const [queueOpen, setQueueOpen] = useState(false);
  const [shareTrack, setShareTrack] = useState<Track | null>(null);

  // Catalog & Search (all full-length tracks — zero 30s previews)
  const [hindiTrending, setHindiTrending] = useState<Track[]>([]);
  const [punjabiHits, setPunjabiHits] = useState<Track[]>([]);
  const [lofiNight, setLofiNight] = useState<Track[]>([]);
  const [loadingHome, setLoadingHome] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [primaryResults, setPrimaryResults] = useState<Track[]>([]);
  const [indieResults, setIndieResults] = useState<Track[]>([]);

  // Local Offline Library (session-scoped object URLs)
  const [localTracks, setLocalTracks] = useState<Track[]>([]);
  const [dragActive, setDragActive] = useState(false);

  // Persisted Library
  const [likedTracks, setLikedTracks] = useState<Track[]>(() => loadLikedTracks());
  const [recentTracks, setRecentTracks] = useState<Track[]>(() => loadRecentTracks());
  const [playlists, setPlaylists] = useState<Playlist[]>(() => loadPlaylists());
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);

  // Playback State
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState<number>(() => loadVolume());
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  // Lyrics State
  const [syncedLyrics, setSyncedLyrics] = useState<LyricLine[]>([]);
  const [plainLyrics, setPlainLyrics] = useState<string[]>([]);
  const [lyricsLoading, setLyricsLoading] = useState(false);

  // PWA & iOS Safari Detection
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const isIos = useMemo(() => /iphone|ipad|ipod/i.test(window.navigator.userAgent), []);

  useEffect(() => {
    const t = window.setTimeout(() => setShowSplash(false), 1350);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsStandalone(true);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingHome(true);
    fetchHomeShelves().then((shelves) => {
      if (active) {
        setHindiTrending(shelves.hindiTrending);
        setPunjabiHits(shelves.punjabiHits);
        setLofiNight(shelves.lofiNight);
        setLoadingHome(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    saveLikedTracks(likedTracks);
  }, [likedTracks]);

  useEffect(() => {
    saveRecentTracks(recentTracks);
  }, [recentTracks]);

  useEffect(() => {
    savePlaylists(playlists);
  }, [playlists]);

  useEffect(() => {
    saveVolume(volume);
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  // Load lyrics whenever track changes
  useEffect(() => {
    if (!currentTrack) {
      setSyncedLyrics([]);
      setPlainLyrics([]);
      return;
    }
    let active = true;
    setLyricsLoading(true);
    fetchLyrics(currentTrack.title, currentTrack.artist).then((res) => {
      if (active) {
        setSyncedLyrics(res.synced);
        setPlainLyrics(res.plain);
        setLyricsLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [currentTrack?.id]);

  // Clean up object URLs on unmount
  const localTracksRef = useRef<Track[]>([]);
  localTracksRef.current = localTracks;
  useEffect(() => {
    return () => {
      localTracksRef.current.forEach((t) => {
        if (t.streamUrl.startsWith('blob:')) URL.revokeObjectURL(t.streamUrl);
      });
    };
  }, []);

  const isTrackLiked = useCallback(
    (track: Track | null) => Boolean(track && likedTracks.some((t) => t.id === track.id)),
    [likedTracks],
  );

  const playTrack = useCallback((track: Track, list?: Track[]) => {
    setPlaybackError(null);
    setCurrentTrack(track);
    if (list && list.length > 0) setQueue(list);
    else setQueue((prev) => (prev.some((t) => t.id === track.id) ? prev : [track, ...prev]));
    setRecentTracks((prev) => [track, ...prev.filter((t) => t.id !== track.id)].slice(0, 24));
    setCurrentTime(0);

    const el = audioRef.current;
    if (el) {
      el.src = track.streamUrl;
      el.volume = muted ? 0 : volume;
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          setIsPlaying(false);
          setPlaybackError('Could not play this track right now. Try another song.');
        });
    }
  }, [muted, volume]);

  const togglePlay = useCallback(() => {
    const el = audioRef.current;
    if (!el || !currentTrack) return;
    if (el.paused) {
      el.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, [currentTrack]);

  const playNext = useCallback(() => {
    if (queue.length === 0) return;
    if (repeat === 'one' && currentTrack) {
      playTrack(currentTrack, queue);
      return;
    }
    if (shuffle && queue.length > 1) {
      const others = queue.filter((t) => t.id !== currentTrack?.id);
      playTrack(others[Math.floor(Math.random() * others.length)], queue);
      return;
    }
    const idx = queue.findIndex((t) => t.id === currentTrack?.id);
    const nextIdx = idx + 1;
    if (nextIdx < queue.length) playTrack(queue[nextIdx], queue);
    else if (repeat === 'all') playTrack(queue[0], queue);
    else setIsPlaying(false);
  }, [currentTrack, playTrack, queue, repeat, shuffle]);

  const playPrev = useCallback(() => {
    const el = audioRef.current;
    if (el && el.currentTime > 3) {
      el.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (queue.length === 0) return;
    const idx = queue.findIndex((t) => t.id === currentTrack?.id);
    const prevIdx = idx <= 0 ? queue.length - 1 : idx - 1;
    playTrack(queue[prevIdx], queue);
  }, [currentTrack, playTrack, queue]);

  const handleSeek = useCallback((sec: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, sec);
    setCurrentTime(el.currentTime);
  }, []);

  const toggleLike = useCallback((track: Track | null) => {
    if (!track) return;
    setLikedTracks((prev) =>
      prev.some((t) => t.id === track.id) ? prev.filter((t) => t.id !== track.id) : [track, ...prev],
    );
  }, []);

  // OS MediaSession integration (iOS Lock Screen, Windows Media Overlay, macOS Now Playing)
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album || 'AshharMusic',
        artwork: currentTrack.artworkUrl
          ? [{ src: currentTrack.artworkUrl, sizes: '512x512', type: 'image/jpeg' }]
          : [{ src: './icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
      });
      navigator.mediaSession.setActionHandler('play', () => togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => togglePlay());
      navigator.mediaSession.setActionHandler('previoustrack', () => playPrev());
      navigator.mediaSession.setActionHandler('nexttrack', () => playNext());
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') handleSeek(details.seekTime);
      });
    } catch {
      // Ignore MediaSession errors on older browsers
    }
  }, [currentTrack, handleSeek, playNext, playPrev, togglePlay]);

  // Desktop Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setView('search');
        window.setTimeout(() => searchInputRef.current?.focus(), 40);
        return;
      }
      if (typing) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        handleSeek(currentTime + 5);
      } else if (e.key === 'ArrowLeft') {
        handleSeek(currentTime - 5);
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((v) => !v);
      } else if (e.key.toLowerCase() === 'l') {
        setView((v) => (v === 'lyrics' ? 'home' : 'lyrics'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentTime, handleSeek, togglePlay]);

  const runSearch = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setSearching(true);
    setView('search');
    const { primaryTracks, indieTracks } = await searchAllMusic(trimmed);
    setPrimaryResults(primaryTracks);
    setIndieResults(indieTracks);
    setSearching(false);
  }, []);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(searchQuery);
  };

  const handleLocalFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: Track[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('audio/') && !/\.(mp3|flac|m4a|wav|ogg|aac|opus)$/i.test(file.name)) continue;
      const base = file.name.replace(/\.[^.]+$/, '');
      const parts = base.split(' - ');
      const artist = parts.length >= 2 ? parts[0].trim() : 'Local File';
      const title = parts.length >= 2 ? parts.slice(1).join(' - ').trim() : base.trim();
      added.push({
        id: `local:${file.name}:${file.size}:${file.lastModified}`,
        title: title || file.name,
        artist,
        album: 'Local Audio · Offline',
        artworkUrl: '',
        streamUrl: URL.createObjectURL(file),
        durationSec: 0,
        source: 'local',
      });
    }
    if (added.length > 0) {
      setLocalTracks((prev) => [...added, ...prev]);
      setView('local');
      playTrack(added[0], [...added, ...localTracks]);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    handleLocalFiles(e.dataTransfer.files);
  };

  const handleInstallClick = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') setInstallPrompt(null);
    } else {
      setView('install');
    }
  };

  const createPlaylist = (e: FormEvent) => {
    e.preventDefault();
    const name = newPlaylistName.trim();
    if (!name) return;
    const next: Playlist = { id: `pl_${Date.now()}`, name, trackIds: [], createdAt: Date.now() };
    setPlaylists((prev) => [next, ...prev]);
    setNewPlaylistName('');
    setSelectedPlaylistId(next.id);
  };

  const toggleTrackInPlaylist = (playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id !== playlistId
          ? pl
          : {
              ...pl,
              trackIds: pl.trackIds.includes(trackId)
                ? pl.trackIds.filter((id) => id !== trackId)
                : [trackId, ...pl.trackIds],
            },
      ),
    );
  };

  const allKnownTracks = useMemo(() => {
    const map = new Map<string, Track>();
    [
      ...localTracks,
      ...likedTracks,
      ...recentTracks,
      ...hindiTrending,
      ...punjabiHits,
      ...lofiNight,
      ...primaryResults,
      ...indieResults,
    ].forEach((t) => map.set(t.id, t));
    return map;
  }, [hindiTrending, indieResults, likedTracks, localTracks, lofiNight, primaryResults, punjabiHits, recentTracks]);

  const navItems: { id: ViewId; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'search', label: 'Search', icon: Search },
    { id: 'library', label: 'Library', icon: Library },
    { id: 'local', label: 'Local', icon: FolderOpen },
    { id: 'lyrics', label: 'Lyrics', icon: Mic2 },
  ];

  const renderTrackCard = (track: Track, list: Track[]) => {
    const active = currentTrack?.id === track.id;
    return (
      <div
        key={track.id}
        className={`group flex flex-col gap-2.5 rounded-2xl border p-3 transition duration-200 ${
          active
            ? 'border-[#1ED760]/50 bg-[#13261B]'
            : 'border-white/5 bg-[#0F1311] hover:border-white/15 hover:bg-[#171D1A]'
        }`}
      >
        <div className="relative aspect-square overflow-hidden rounded-xl bg-[#171D1A]">
          {track.artworkUrl ? (
            <img src={track.artworkUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[#1ED760]">
              <Music2 className="h-10 w-10" aria-hidden="true" />
            </div>
          )}
          <button
            type="button"
            onClick={() => (active ? togglePlay() : playTrack(track, list))}
            aria-label={active && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
            className={`absolute bottom-2.5 right-2.5 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#1ED760] text-[#070908] shadow-xl transition duration-200 hover:scale-105 ${
              active ? 'opacity-100' : 'opacity-95 md:translate-y-2 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100'
            }`}
          >
            {active && isPlaying ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5 translate-x-[1px]" aria-hidden="true" />}
          </button>
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{track.title}</p>
          <p className="truncate text-xs text-[#9BB0A3]">
            {track.artist}
            {track.durationSec > 0 ? ` · ${formatTime(track.durationSec)}` : ''}
          </p>
        </div>
      </div>
    );
  };

  const renderTrackRow = (track: Track, list: Track[], index: number) => {
    const active = currentTrack?.id === track.id;
    const liked = isTrackLiked(track);
    return (
      <div
        key={track.id}
        className={`flex items-center gap-3 rounded-xl px-3 py-2 transition ${
          active ? 'bg-[#13261B]' : 'hover:bg-white/5'
        }`}
      >
        <button
          type="button"
          onClick={() => (active ? togglePlay() : playTrack(track, list))}
          aria-label={`Play ${track.title}`}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-xs font-semibold text-[#9BB0A3] hover:text-[#1ED760]"
        >
          {active && isPlaying ? <Pause className="h-4 w-4 text-[#1ED760]" /> : active ? <Play className="h-4 w-4 text-[#1ED760]" /> : index + 1}
        </button>
        {track.artworkUrl ? (
          <img src={track.artworkUrl} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
        ) : (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#171D1A] text-[#1ED760]">
            <Music2 className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
        <button
          type="button"
          onClick={() => (active ? togglePlay() : playTrack(track, list))}
          className="min-w-0 flex-1 cursor-pointer text-left"
        >
          <p className={`truncate text-sm font-semibold ${active ? 'text-[#1ED760]' : 'text-white'}`}>{track.title}</p>
          <p className="truncate text-xs text-[#9BB0A3]">{track.artist}</p>
        </button>
        <span className="hidden text-xs text-[#9BB0A3] tabular-nums sm:inline">{formatTime(track.durationSec)}</span>
        <button
          type="button"
          onClick={() => toggleLike(track)}
          aria-label={liked ? 'Unlike track' : 'Like track'}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#9BB0A3] hover:bg-white/10 hover:text-white"
        >
          <Heart className={`h-4 w-4 ${liked ? 'fill-[#1ED760] text-[#1ED760]' : ''}`} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setShareTrack(track)}
          aria-label="Share song card"
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#9BB0A3] hover:bg-white/10 hover:text-white"
        >
          <Share2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    );
  };

  return (
    <div
      className="flex h-full flex-col bg-void text-[#F4F7F5]"
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDrop}
    >
      {/* Hidden native audio element */}
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={playNext}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onError={() => {
          setIsPlaying(false);
          setPlaybackError('Audio stream unavailable. Try another track.');
        }}
      />

      {/* Hidden local file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.flac,.m4a,.wav,.ogg,.opus"
        multiple
        className="hidden"
        onChange={(e) => handleLocalFiles(e.target.files)}
      />

      {/* Subtle one-shot AM splash reveal */}
      {showSplash && (
        <div
          className="am-splash-overlay fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070908]"
          aria-hidden="true"
        >
          <div className="am-splash-mark flex flex-col items-center gap-3">
            <img src="./icons/icon-192.png" alt="" className="h-24 w-24 rounded-3xl border border-[#1ED760]/40 shadow-2xl" />
            <span className="text-2xl font-extrabold tracking-tight text-white">AshharMusic</span>
          </div>
        </div>
      )}

      {/* Drag & drop overlay */}
      {dragActive && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center border-4 border-dashed border-[#1ED760] bg-[#070908]/85 backdrop-blur-sm">
          <div className="text-center">
            <Upload className="mx-auto mb-2 h-10 w-10 text-[#1ED760]" aria-hidden="true" />
            <p className="text-xl font-bold text-white">Drop audio files to play locally</p>
            <p className="text-sm text-[#9BB0A3]">MP3, FLAC, M4A, WAV, OGG supported</p>
          </div>
        </div>
      )}

      {/* Main Layout */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-white/10 bg-[#0A0D0B] p-4 md:flex">
          <div className="space-y-6">
            <button
              type="button"
              onClick={() => setView('home')}
              className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-1 py-1 text-left"
            >
              <img src="./icons/icon-192.png" alt="AshharMusic" className="h-9 w-9 rounded-xl border border-[#1ED760]/35" />
              <div>
                <span className="block text-base font-extrabold leading-none text-white">AshharMusic</span>
                <span className="mt-0.5 block text-[11px] font-medium text-[#1ED760]">Web &amp; Desktop</span>
              </div>
            </button>

            <nav className="space-y-1" aria-label="Main navigation">
              {navItems.map(({ id, label, icon: Icon }) => {
                const active = view === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setView(id)}
                    className={`flex min-h-[42px] w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${
                      active
                        ? 'bg-[#1ED760]/15 text-[#1ED760]'
                        : 'text-[#9BB0A3] hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {label}
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-white/10 pt-4">
              <p className="mb-2 px-3 text-xs font-semibold text-[#9BB0A3]">Your Playlists</p>
              <div className="max-h-48 space-y-1 overflow-y-auto">
                {playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      setSelectedPlaylistId(pl.id);
                      setView('library');
                    }}
                    className="block w-full cursor-pointer truncate rounded-lg px-3 py-1.5 text-left text-xs font-medium text-[#DCE6DF] hover:bg-white/5"
                  >
                    {pl.name} ({pl.trackIds.length})
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#1ED760] px-4 text-sm font-bold text-[#070908] transition hover:brightness-110"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {isStandalone ? 'App Installed' : 'Install App'}
          </button>
        </aside>

        {/* Center Main Stage */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Top sticky header */}
          <header
            className="flex shrink-0 items-center gap-3 border-b border-white/10 bg-[#090C0A]/90 px-4 py-3 backdrop-blur-md"
            style={{ paddingTop: 'calc(0.75rem + var(--safe-top))' }}
          >
            <img src="./icons/icon-192.png" alt="AshharMusic" className="h-8 w-8 rounded-lg md:hidden" />
            <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-lg">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9BB0A3]" aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search songs, artists, moods…"
                aria-label="Search music"
                className="h-10 w-full rounded-full border border-white/10 bg-[#141916] pl-10 pr-4 text-sm text-white placeholder-[#9BB0A3] outline-none transition focus:border-[#1ED760] focus:ring-2 focus:ring-[#1ED760]/25"
              />
            </form>
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#1ED760]/40 bg-[#1ED760]/12 px-3.5 text-xs font-bold text-[#1ED760] transition hover:bg-[#1ED760]/20 md:hidden"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {isIos ? 'Add App' : 'Install'}
            </button>
          </header>

          {/* Scrollable content */}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
            {playbackError && (
              <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-950/40 px-4 py-2.5 text-xs text-red-200">
                <span>{playbackError}</span>
                <button type="button" onClick={() => setPlaybackError(null)} aria-label="Dismiss error" className="cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {view === 'home' && (
              <div className="space-y-8 pb-6">
                {/* Focused hero */}
                <section className="relative overflow-hidden rounded-3xl border border-[#1ED760]/20 bg-gradient-to-br from-[#12291C] via-[#0F1311] to-[#080A09] p-6 sm:p-8">
                  <div className="relative z-10 max-w-xl">
                    <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                      Music made for every screen
                    </h1>
                    <p className="mt-2 text-sm leading-relaxed text-[#B8C7BE]">
                      Stream free full-length tracks, drop your own FLAC or MP3 files, follow real-time synced lyrics, and install AshharMusic on your Desktop or iPhone Home Screen.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (hindiTrending[0]) playTrack(hindiTrending[0], hindiTrending);
                          else setView('search');
                        }}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#1ED760] px-6 text-sm font-bold text-[#070908] transition hover:brightness-110"
                      >
                        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                        Start Listening
                      </button>
                      <button
                        type="button"
                        onClick={() => setView('install')}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 text-sm font-semibold text-white transition hover:bg-white/10"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        Desktop &amp; iOS Install
                      </button>
                    </div>
                  </div>
                </section>

                {/* Quick search moods */}
                <div className="flex flex-wrap gap-2">
                  {MOOD_CHIPS.map((mood) => (
                    <button
                      key={mood}
                      type="button"
                      onClick={() => {
                        setSearchQuery(mood);
                        void runSearch(mood);
                      }}
                      className="min-h-[38px] cursor-pointer rounded-full border border-white/10 bg-[#121714] px-4 text-xs font-semibold text-[#DCE6DF] transition hover:border-[#1ED760]/50 hover:text-[#1ED760]"
                    >
                      {mood}
                    </button>
                  ))}
                </div>

                {/* Recently played */}
                {recentTracks.length > 0 && (
                  <section>
                    <h2 className="mb-3 text-lg font-bold text-white">Recently Played</h2>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                      {recentTracks.slice(0, 5).map((t) => renderTrackCard(t, recentTracks))}
                    </div>
                  </section>
                )}

                {/* Trending Full-Length Shelves */}
                {loadingHome ? (
                  <section>
                    <h2 className="mb-3 text-lg font-bold text-white">Trending Full Tracks</h2>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                      {Array.from({ length: 10 }).map((_, i) => (
                        <div key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-white/5" />
                      ))}
                    </div>
                  </section>
                ) : hindiTrending.length === 0 && punjabiHits.length === 0 && lofiNight.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-[#0F1311] p-6 text-sm text-[#9BB0A3]">
                    Catalog feed is temporarily offline. Use Search or drop local audio files to listen right away.
                  </div>
                ) : (
                  <>
                    {hindiTrending.length > 0 && (
                      <section>
                        <div className="mb-3 flex items-baseline justify-between gap-2">
                          <h2 className="text-lg font-bold text-white">Trending Hindi Hits</h2>
                          <span className="text-xs text-[#9BB0A3]">Full-length · Up to 320kbps</span>
                        </div>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                          {hindiTrending.map((t) => renderTrackCard(t, hindiTrending))}
                        </div>
                      </section>
                    )}
                    {punjabiHits.length > 0 && (
                      <section>
                        <div className="mb-3 flex items-baseline justify-between gap-2">
                          <h2 className="text-lg font-bold text-white">Punjabi &amp; Trending Beats</h2>
                          <span className="text-xs text-[#9BB0A3]">Full-length streams</span>
                        </div>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                          {punjabiHits.map((t) => renderTrackCard(t, punjabiHits))}
                        </div>
                      </section>
                    )}
                    {lofiNight.length > 0 && (
                      <section>
                        <div className="mb-3 flex items-baseline justify-between gap-2">
                          <h2 className="text-lg font-bold text-white">Late Night Lofi &amp; Chill</h2>
                          <span className="text-xs text-[#9BB0A3]">Full-length streams</span>
                        </div>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                          {lofiNight.map((t) => renderTrackCard(t, lofiNight))}
                        </div>
                      </section>
                    )}
                  </>
                )}
              </div>
            )}

            {view === 'search' && (
              <div className="space-y-6 pb-8">
                <div className="flex flex-wrap gap-2">
                  {MOOD_CHIPS.map((mood) => (
                    <button
                      key={mood}
                      type="button"
                      onClick={() => {
                        setSearchQuery(mood);
                        void runSearch(mood);
                      }}
                      className="min-h-[38px] cursor-pointer rounded-full border border-white/10 bg-[#121714] px-4 text-xs font-semibold text-[#DCE6DF] transition hover:border-[#1ED760]/50 hover:text-[#1ED760]"
                    >
                      {mood}
                    </button>
                  ))}
                </div>

                {searching ? (
                  <p className="py-10 text-center text-sm text-[#9BB0A3]">Searching full-length 320kbps tracks…</p>
                ) : primaryResults.length === 0 && indieResults.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-[#0F1311] p-8 text-center">
                    <Search className="mx-auto mb-2 h-8 w-8 text-[#1ED760]" aria-hidden="true" />
                    <p className="font-semibold text-white">Search any song, artist, or mood</p>
                    <p className="mt-1 text-xs text-[#9BB0A3]">Every result plays full-length audio — press Ctrl+K anytime on desktop.</p>
                  </div>
                ) : (
                  <>
                    {primaryResults.length > 0 && (
                      <section>
                        <div className="mb-3 flex items-baseline justify-between gap-2">
                          <h2 className="text-lg font-bold text-white">Full-Length Songs</h2>
                          <span className="text-xs text-[#9BB0A3]">Up to 320kbps</span>
                        </div>
                        <div className="space-y-1">{primaryResults.map((t, i) => renderTrackRow(t, primaryResults, i))}</div>
                      </section>
                    )}
                    {indieResults.length > 0 && (
                      <section>
                        <div className="mb-3 flex items-baseline justify-between gap-2">
                          <h2 className="text-lg font-bold text-white">More Full Streams</h2>
                          <span className="text-xs text-[#9BB0A3]">Indie &amp; remixes</span>
                        </div>
                        <div className="space-y-1">{indieResults.map((t, i) => renderTrackRow(t, indieResults, i))}</div>
                      </section>
                    )}
                  </>
                )}
              </div>
            )}

            {view === 'library' && (
              <div className="space-y-6 pb-8">
                <section>
                  <h1 className="text-2xl font-extrabold text-white">Your Library</h1>
                  <p className="text-sm text-[#9BB0A3]">Saved locally on this device — private and fast.</p>
                </section>

                <form onSubmit={createPlaylist} className="flex max-w-md gap-2">
                  <input
                    type="text"
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    placeholder="New playlist name…"
                    aria-label="New playlist name"
                    className="h-10 flex-1 rounded-full border border-white/10 bg-[#141916] px-4 text-sm text-white placeholder-[#9BB0A3] outline-none focus:border-[#1ED760]"
                  />
                  <button
                    type="submit"
                    className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-[#1ED760] px-4 text-sm font-bold text-[#070908] hover:brightness-110"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Create
                  </button>
                </form>

                {selectedPlaylistId && (() => {
                  const pl = playlists.find((p) => p.id === selectedPlaylistId);
                  if (!pl) return null;
                  const tracks = pl.trackIds.map((id) => allKnownTracks.get(id)).filter((t): t is Track => Boolean(t));
                  return (
                    <section className="rounded-2xl border border-[#1ED760]/25 bg-[#0F1311] p-4">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h2 className="text-lg font-bold text-white">{pl.name}</h2>
                        <div className="flex items-center gap-2">
                          {currentTrack && (
                            <button
                              type="button"
                              onClick={() => toggleTrackInPlaylist(pl.id, currentTrack.id)}
                              className="cursor-pointer rounded-full border border-[#1ED760]/40 px-3 py-1 text-xs font-semibold text-[#1ED760] hover:bg-[#1ED760]/10"
                            >
                              {pl.trackIds.includes(currentTrack.id) ? 'Remove Current' : '+ Add Current Song'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setPlaylists((prev) => prev.filter((x) => x.id !== pl.id));
                              setSelectedPlaylistId(null);
                            }}
                            aria-label="Delete playlist"
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#9BB0A3] hover:bg-white/10 hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      {tracks.length > 0 ? (
                        <div className="space-y-1">{tracks.map((t, i) => renderTrackRow(t, tracks, i))}</div>
                      ) : (
                        <p className="text-xs text-[#9BB0A3]">Play a song and click &ldquo;+ Add Current Song&rdquo; to build this playlist.</p>
                      )}
                    </section>
                  );
                })()}

                <section>
                  <h2 className="mb-3 text-lg font-bold text-white">Liked Songs ({likedTracks.length})</h2>
                  {likedTracks.length > 0 ? (
                    <div className="space-y-1">{likedTracks.map((t, i) => renderTrackRow(t, likedTracks, i))}</div>
                  ) : (
                    <div className="rounded-2xl border border-white/10 bg-[#0F1311] p-6 text-sm text-[#9BB0A3]">
                      Tap the heart icon on any track to save it here.
                    </div>
                  )}
                </section>
              </div>
            )}

            {view === 'local' && (
              <div className="space-y-6 pb-8">
                <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-dashed border-[#1ED760]/45 bg-[#0F1B14] p-6">
                  <div>
                    <h1 className="text-2xl font-extrabold text-white">Local Music Player</h1>
                    <p className="mt-1 text-sm text-[#9BB0A3]">
                      Drag and drop MP3, FLAC, M4A, WAV, or OGG files — plays privately in your browser without uploading.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#1ED760] px-5 text-sm font-bold text-[#070908] hover:brightness-110"
                  >
                    <FolderOpen className="h-4 w-4" aria-hidden="true" />
                    Add Audio Files
                  </button>
                </section>
                {localTracks.length > 0 ? (
                  <div className="space-y-1">{localTracks.map((t, i) => renderTrackRow(t, localTracks, i))}</div>
                ) : (
                  <div className="rounded-2xl border border-white/10 bg-[#0F1311] p-6 text-sm text-[#9BB0A3]">
                    No local tracks loaded yet. Click &ldquo;Add Audio Files&rdquo; or drag files anywhere onto this window.
                  </div>
                )}
              </div>
            )}

            {view === 'lyrics' && (
              <LyricsView
                track={currentTrack}
                synced={syncedLyrics}
                plain={plainLyrics}
                loading={lyricsLoading}
                currentTime={currentTime}
                onSeek={handleSeek}
              />
            )}

            {view === 'install' && (
              <InstallSheet
                canInstallPwa={Boolean(installPrompt)}
                isStandalone={isStandalone}
                isIos={isIos}
                onPromptInstall={handleInstallClick}
              />
            )}
          </div>
        </main>

        {/* Desktop Queue Drawer */}
        {queueOpen && (
          <aside className="hidden w-72 shrink-0 flex-col border-l border-white/10 bg-[#0A0D0B] p-4 lg:flex">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <ListMusic className="h-4 w-4 text-[#1ED760]" aria-hidden="true" />
                Up Next ({queue.length})
              </h2>
              <button
                type="button"
                onClick={() => setQueueOpen(false)}
                aria-label="Close queue"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#9BB0A3] hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
              {queue.map((t) => {
                const active = currentTrack?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => playTrack(t, queue)}
                    className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl p-2 text-left transition ${
                      active ? 'bg-[#1ED760]/15' : 'hover:bg-white/5'
                    }`}
                  >
                    {t.artworkUrl ? (
                      <img src={t.artworkUrl} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#171D1A] text-[#1ED760]">
                        <Music2 className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-xs font-semibold ${active ? 'text-[#1ED760]' : 'text-white'}`}>{t.title}</p>
                      <p className="truncate text-[11px] text-[#9BB0A3]">{t.artist}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>

      {/* Player Bar */}
      <PlayerBar
        track={currentTrack}
        isPlaying={isPlaying}
        isLiked={isTrackLiked(currentTrack)}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        muted={muted}
        shuffle={shuffle}
        repeat={repeat}
        lyricsOpen={view === 'lyrics'}
        queueOpen={queueOpen}
        onTogglePlay={togglePlay}
        onPrev={playPrev}
        onNext={playNext}
        onSeek={handleSeek}
        onVolume={(v) => {
          setVolume(v);
          if (muted && v > 0) setMuted(false);
        }}
        onToggleMute={() => setMuted((v) => !v)}
        onToggleShuffle={() => setShuffle((v) => !v)}
        onCycleRepeat={() => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))}
        onToggleLike={() => toggleLike(currentTrack)}
        onToggleLyrics={() => setView((v) => (v === 'lyrics' ? 'home' : 'lyrics'))}
        onToggleQueue={() => setQueueOpen((v) => !v)}
        onShare={() => setShareTrack(currentTrack)}
      />

      {/* Mobile / iOS Safari Bottom Tab Bar */}
      <nav
        className="flex shrink-0 items-center justify-around border-t border-white/10 bg-[#080A09] px-2 pt-1.5 md:hidden"
        style={{ paddingBottom: 'calc(0.5rem + var(--safe-bottom))' }}
        aria-label="Mobile navigation"
      >
        {navItems.map(({ id, label, icon: Icon }) => {
          const active = view === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`flex min-h-[44px] min-w-[54px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[10px] font-semibold transition ${
                active ? 'text-[#1ED760]' : 'text-[#9BB0A3]'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </nav>

      <ShareCardModal track={shareTrack} onClose={() => setShareTrack(null)} />
    </div>
  );
}
