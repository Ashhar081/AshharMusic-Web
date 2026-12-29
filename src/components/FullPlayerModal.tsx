import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronDown as ArrowDown,
  ChevronUp as ArrowUp,
  Gauge,
  Heart,
  Info,
  ListMusic,
  Mic2,
  MoreHorizontal,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  LyricLine,
  NowPlayingBackgroundStyle,
  NowPlayingDesign,
  RepeatMode,
  SeekbarStyle,
  Track,
} from '../types';
import { extractArtworkPalette, formatTime } from '../lib/musicApi';
import { audioEngine } from '../lib/audioEngine';

interface FullPlayerModalProps {
  open: boolean;
  initialTab: 'art' | 'lyrics' | 'queue';
  track: Track | null;
  queue: Track[];
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  liked: boolean;
  lyrics: LyricLine[];
  plainLyrics: string[];
  lyricsLoading: boolean;
  sleepMinutesLeft: number | null;
  settings: AppSettings;
  onClose: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: () => void;
  onPlayFromQueue: (track: Track) => void;
  onMoveQueueItem: (index: number, dir: -1 | 1) => void;
  onRemoveQueueItem: (index: number) => void;
  onClearQueue: () => void;
  onOpenEq: () => void;
  onOpenShare: () => void;
  onOpenJam: () => void;
  onOpenTrackMenu: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onSetSleepTimer: (minutes: number | null) => void;
}

export function FullPlayerModal({
  open,
  initialTab,
  track,
  queue,
  isPlaying,
  currentTime,
  duration,
  shuffle,
  repeatMode,
  liked,
  lyrics,
  plainLyrics,
  lyricsLoading,
  sleepMinutesLeft,
  settings,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onPlayFromQueue,
  onMoveQueueItem,
  onRemoveQueueItem,
  onClearQueue,
  onOpenEq,
  onOpenShare,
  onOpenJam,
  onOpenTrackMenu,
  onUpdateSettings,
  onSetSleepTimer,
}: FullPlayerModalProps) {
  const [tab, setTab] = useState<'art' | 'lyrics' | 'queue'>(initialTab);
  const [palette, setPalette] = useState<[string, string, string]>(['#1ED760', '#0F3D24', '#0A1014']);
  const [showControlsSheet, setShowControlsSheet] = useState(false);
  const [showSignalPath, setShowSignalPath] = useState(false);
  const [showLyricsMenu, setShowLyricsMenu] = useState(false);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (!track?.artworkUrl) return;
    let active = true;
    extractArtworkPalette(track.artworkUrl).then((pal) => {
      if (active) setPalette(pal);
    });
    return () => {
      active = false;
    };
  }, [track?.artworkUrl]);

  const effectiveTime = currentTime + settings.lyricsOffsetSec;
  const activeLyricIndex = useMemo(() => {
    if (lyrics.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < lyrics.length; i++) {
      if (lyrics[i].timeSec <= effectiveTime + 0.15) idx = i;
      else break;
    }
    return idx;
  }, [lyrics, effectiveTime]);

  useEffect(() => {
    if (tab === 'lyrics' && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLyricIndex, tab]);

  // Deterministic waveform bars per track ID
  const waveBars = useMemo(() => {
    const seed = (track?.id || 'am').split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 17, 13);
    return Array.from({ length: 48 }, (_, i) => {
      const v = Math.abs(Math.sin((seed + i * 2.13) * 0.45) * 0.65 + Math.cos((seed + i * 0.9) * 0.8) * 0.35);
      return Math.max(0.2, Math.min(1, v));
    });
  }, [track?.id]);

  if (!open || !track) return null;

  const pct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const renderBackdrop = (style: NowPlayingBackgroundStyle) => {
    if (style === 'solid') {
      return <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${palette[1]} 0%, #09090b 100%)` }} />;
    }
    if (style === 'monet_colors') {
      return (
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(160deg, ${palette[1]} 0%, ${palette[2]} 55%, #070709 100%)`,
          }}
        />
      );
    }
    if (style === 'monet_dynamic') {
      return (
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 20% 20%, ${palette[0]}88 0%, transparent 55%), radial-gradient(circle at 80% 75%, ${palette[1]}bb 0%, transparent 60%), #09090b`,
          }}
        />
      );
    }
    if (style === 'static_blur') {
      return (
        <>
          {track.artworkUrl && (
            <img
              src={track.artworkUrl}
              alt=""
              className="absolute inset-0 w-full h-full object-cover scale-125 blur-[64px] opacity-55"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/55 to-black/90" />
        </>
      );
    }
    // fluid default
    return (
      <div className="absolute inset-0 overflow-hidden bg-[#07070a]">
        <div
          className="absolute -top-1/4 -left-1/4 w-[80vw] h-[80vw] rounded-full blur-[90px] opacity-60 am-fluid-blob-a"
          style={{ background: palette[0] }}
        />
        <div
          className="absolute -bottom-1/4 -right-1/4 w-[85vw] h-[85vw] rounded-full blur-[100px] opacity-60 am-fluid-blob-b"
          style={{ background: palette[1] }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-black/45 to-black/85" />
      </div>
    );
  };

  const renderSeekbar = (style: SeekbarStyle) => {
    if (style === 'waveform') {
      return (
        <div className="w-full flex items-center gap-[2px] h-10 cursor-pointer" onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          onSeek(ratio * duration);
        }}>
          {waveBars.map((h, i) => {
            const filled = (i / waveBars.length) * 100 <= pct;
            return (
              <div
                key={i}
                className="flex-1 rounded-full transition-colors duration-100"
                style={{
                  height: `${Math.round(h * 34)}px`,
                  background: filled ? 'var(--am-accent)' : 'rgba(255,255,255,0.22)',
                }}
              />
            );
          })}
        </div>
      );
    }
    if (style === 'wavy') {
      return (
        <div className="relative w-full h-8 flex items-center">
          <div className="absolute inset-x-0 h-1 rounded-full bg-white/20" />
          <div className="absolute left-0 top-1/2 -translate-y-1/2 overflow-hidden h-5 pointer-events-none" style={{ width: `${pct}%` }}>
            <svg width="800" height="20" viewBox="0 0 800 20" className={isPlaying ? 'am-wave-animate' : ''}>
              <path
                d={Array.from({ length: 34 }, (_, i) => {
                  const x = i * 24;
                  return `${i === 0 ? 'M' : 'Q'} ${x + 6} ${i % 2 === 0 ? 4 : 16}, ${x + 12} 10 Q ${x + 18} ${i % 2 === 0 ? 16 : 4}, ${x + 24} 10`;
                }).join(' ')}
                fill="none"
                stroke="var(--am-accent)"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(1, duration)}
            step={0.1}
            value={Math.min(currentTime, Math.max(1, duration))}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="relative z-10 w-full opacity-0 h-8 cursor-pointer"
            aria-label="Seek"
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full shadow-lg pointer-events-none"
            style={{ left: `${pct}%`, background: 'var(--am-accent)' }}
          />
        </div>
      );
    }
    return (
      <input
        type="range"
        min={0}
        max={Math.max(1, duration)}
        step={0.1}
        value={Math.min(currentTime, Math.max(1, duration))}
        onChange={(e) => onSeek(Number(e.target.value))}
        className="am-range w-full"
        aria-label="Seek"
      />
    );
  };

  const renderTransport = (design: NowPlayingDesign) => {
    const playShape =
      design === 'classic'
        ? 'w-24 h-14 rounded-full'
        : design === 'gallery'
          ? 'w-16 h-16 rounded-2xl'
          : design === 'mosaic'
            ? 'w-20 h-16 rounded-[22px]'
            : design === 'focus'
              ? 'w-14 h-14 rounded-full'
              : 'w-[72px] h-[72px] rounded-full';
    const skipShape =
      design === 'gallery'
        ? 'w-12 h-12 rounded-xl bg-white/10'
        : design === 'mosaic'
          ? 'w-12 h-12 rounded-2xl bg-white/12'
          : design === 'orbit'
            ? 'w-12 h-12 rounded-full bg-white/10'
            : 'w-11 h-11 rounded-full hover:bg-white/10';
    return (
      <div className="flex items-center justify-between gap-2 w-full max-w-sm mx-auto">
        <button
          type="button"
          onClick={onToggleShuffle}
          className="p-2.5 rounded-full hover:bg-white/10 transition-colors"
          style={{ color: shuffle ? 'var(--am-accent)' : 'rgba(255,255,255,0.7)' }}
          aria-label="Shuffle"
        >
          <Shuffle className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={onPrev}
          className={`${skipShape} flex items-center justify-center text-white transition-transform active:scale-95`}
          aria-label="Previous"
        >
          <SkipBack className="w-5 h-5 fill-current" />
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          className={`${playShape} flex items-center justify-center shadow-2xl transition-transform hover:scale-105 active:scale-95 am-accent-bg`}
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause className="w-7 h-7 fill-current" /> : <Play className="w-7 h-7 fill-current ml-0.5" />}
        </button>
        <button
          type="button"
          onClick={onNext}
          className={`${skipShape} flex items-center justify-center text-white transition-transform active:scale-95`}
          aria-label="Next"
        >
          <SkipForward className="w-5 h-5 fill-current" />
        </button>
        <button
          type="button"
          onClick={onCycleRepeat}
          className="p-2.5 rounded-full hover:bg-white/10 transition-colors"
          style={{ color: repeatMode !== 'off' ? 'var(--am-accent)' : 'rgba(255,255,255,0.7)' }}
          aria-label="Repeat"
        >
          {repeatMode === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
        </button>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 text-white flex flex-col overflow-hidden">
      {renderBackdrop(settings.nowPlayingBg)}

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-4 md:px-8 pt-4 pb-2 shrink-0" style={{ paddingTop: 'calc(var(--safe-top) + 12px)' }}>
        <button type="button" onClick={onClose} className="p-2 rounded-full bg-white/10 hover:bg-white/15 backdrop-blur-md" aria-label="Collapse player">
          <ChevronDown className="w-5 h-5" />
        </button>

        {/* Center Tabs: Art / Lyrics / Queue */}
        <div className="flex items-center gap-1 p-1 rounded-full bg-black/35 backdrop-blur-md border border-white/10">
          {(
            [
              ['art', 'Playing'],
              ['lyrics', 'Lyrics'],
              ['queue', `Queue (${queue.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all"
              style={
                tab === id
                  ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' }
                  : { color: 'rgba(255,255,255,0.72)' }
              }
            >
              {label}
            </button>
          ))}
        </div>

        <button type="button" onClick={onOpenTrackMenu} className="p-2 rounded-full bg-white/10 hover:bg-white/15 backdrop-blur-md" aria-label="Options">
          <MoreHorizontal className="w-5 h-5" />
        </button>
      </header>

      {/* Main Content */}
      <div className="relative z-10 flex-1 overflow-y-auto px-6 md:px-10 py-3 flex flex-col items-center">
        {tab === 'art' && (
          <div className="w-full max-w-md flex flex-col items-center my-auto gap-5">
            <div
              className={`w-[72vw] max-w-[330px] aspect-square overflow-hidden shadow-[0_28px_70px_rgba(0,0,0,0.58)] border border-white/15 transition-all ${
                settings.rotateArtwork ? `rounded-full am-vinyl-spin ${isPlaying ? '' : 'am-vinyl-paused'}` : 'rounded-[30px]'
              }`}
            >
              {track.artworkUrl ? (
                <img src={track.artworkUrl} alt={track.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-emerald-500 to-black text-5xl font-black text-black">
                  AM
                </div>
              )}
            </div>

            <div className="w-full flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-xl md:text-2xl font-extrabold leading-tight truncate">{track.title}</h2>
                <p className="text-sm text-white/75 truncate mt-0.5">{track.artist}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowSignalPath(true)}
                  className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/15 hover:bg-white/25 border border-white/15"
                >
                  {track.quality || (track.source === 'local' ? 'LOCAL' : 'HD')}
                </button>
                <button type="button" onClick={onToggleLike} className="p-2 rounded-full hover:bg-white/10" aria-label="Like">
                  <Heart
                    className="w-6 h-6"
                    style={{ color: liked ? 'var(--am-accent)' : '#fff', fill: liked ? 'var(--am-accent)' : 'none' }}
                  />
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'lyrics' && (
          <div className="w-full max-w-2xl flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">{track.title}</div>
                <div className="text-xs text-white/65 truncate">{track.artist}</div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowLyricsMenu((v) => !v)}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white/12 hover:bg-white/20"
                >
                  Style &amp; Sync
                </button>
                <button
                  type="button"
                  onClick={onOpenShare}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 am-accent-bg"
                >
                  <Share2 className="w-3.5 h-3.5" /> Card
                </button>
              </div>
            </div>

            {showLyricsMenu && (
              <div className="mb-4 p-3.5 rounded-2xl bg-black/45 backdrop-blur-md border border-white/15 flex flex-col gap-3 text-xs">
                <div className="flex flex-wrap gap-2">
                  {(['karaoke', 'center', 'editorial'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onUpdateSettings({ lyricsStyle: s })}
                      className="px-3 py-1 rounded-full font-semibold capitalize"
                      style={
                        settings.lyricsStyle === s
                          ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' }
                          : { background: 'rgba(255,255,255,0.12)' }
                      }
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3">
                  <span className="w-20 text-white/70">Size ({settings.lyricsSizePx}px)</span>
                  <input
                    type="range"
                    min={16}
                    max={34}
                    step={1}
                    value={settings.lyricsSizePx}
                    onChange={(e) => onUpdateSettings({ lyricsSizePx: Number(e.target.value) })}
                    className="am-range flex-1"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <span className="w-20 text-white/70">Sync ({settings.lyricsOffsetSec > 0 ? `+${settings.lyricsOffsetSec}` : settings.lyricsOffsetSec}s)</span>
                  <input
                    type="range"
                    min={-5}
                    max={5}
                    step={0.25}
                    value={settings.lyricsOffsetSec}
                    onChange={(e) => onUpdateSettings({ lyricsOffsetSec: Number(e.target.value) })}
                    className="am-range flex-1"
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto py-6 flex flex-col gap-4">
              {lyricsLoading ? (
                <div className="text-center text-white/60 text-sm py-12">Loading synced lyrics…</div>
              ) : lyrics.length > 0 ? (
                lyrics.map((ln, idx) => {
                  const isActive = idx === activeLyricIndex;
                  const alignClass = settings.lyricsStyle === 'center' ? 'text-center' : 'text-left';
                  return (
                    <button
                      key={`${ln.timeSec}-${idx}`}
                      ref={isActive ? activeLineRef : null}
                      type="button"
                      onClick={() => onSeek(Math.max(0, ln.timeSec - settings.lyricsOffsetSec))}
                      className={`block w-full transition-all duration-300 ${alignClass}`}
                      style={{
                        fontSize: `${isActive ? settings.lyricsSizePx + 3 : settings.lyricsSizePx}px`,
                        fontWeight: isActive ? 800 : settings.lyricsStyle === 'editorial' ? 500 : 600,
                        color: isActive ? '#FFFFFF' : 'rgba(255,255,255,0.42)',
                        textShadow: isActive && settings.lyricsStyle === 'karaoke' ? '0 0 28px rgba(var(--am-accent-rgb), 0.7)' : 'none',
                        transform: isActive ? 'scale(1.015)' : 'scale(1)',
                        transformOrigin: settings.lyricsStyle === 'center' ? 'center' : 'left center',
                      }}
                    >
                      {ln.text}
                    </button>
                  );
                })
              ) : plainLyrics.length > 0 ? (
                plainLyrics.map((ln, idx) => (
                  <p key={idx} className="text-white/85 leading-relaxed" style={{ fontSize: `${settings.lyricsSizePx - 2}px` }}>
                    {ln}
                  </p>
                ))
              ) : (
                <div className="text-center text-white/60 text-sm py-16 flex flex-col items-center gap-2">
                  <Mic2 className="w-8 h-8 opacity-50" />
                  <span>No synced lyrics found for this song.</span>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'queue' && (
          <div className="w-full max-w-xl flex-1 flex flex-col gap-2">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-white/70">Up Next · {queue.length}</span>
              <button
                type="button"
                onClick={onClearQueue}
                className="text-xs text-red-300 hover:text-red-200 flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </button>
            </div>
            <div className="flex flex-col gap-1.5 pb-4">
              {queue.map((q, idx) => {
                const current = q.id === track.id;
                return (
                  <div
                    key={`${q.id}-${idx}`}
                    onClick={() => onPlayFromQueue(q)}
                    className="flex items-center gap-2.5 p-2 rounded-2xl border cursor-pointer"
                    style={{
                      background: current ? 'rgba(var(--am-accent-rgb), 0.2)' : 'rgba(255,255,255,0.07)',
                      borderColor: current ? 'rgba(var(--am-accent-rgb), 0.45)' : 'rgba(255,255,255,0.08)',
                    }}
                  >
                    <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 bg-black/40">
                      {q.artworkUrl ? <img src={q.artworkUrl} alt="" className="w-full h-full object-cover" /> : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate">{q.title}</div>
                      <div className="text-[11px] text-white/65 truncate">{q.artist}</div>
                    </div>
                    <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => onMoveQueueItem(idx, -1)} className="p-1.5 rounded-full hover:bg-white/15" aria-label="Move up">
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => onMoveQueueItem(idx, 1)} className="p-1.5 rounded-full hover:bg-white/15" aria-label="Move down">
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => onRemoveQueueItem(idx)} className="p-1.5 rounded-full hover:bg-white/15 text-red-300" aria-label="Remove">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom controls */}
      <footer className="relative z-10 px-6 md:px-10 pt-2 shrink-0 flex flex-col gap-3" style={{ paddingBottom: 'calc(var(--safe-bottom) + 18px)' }}>
        <div className="w-full max-w-md mx-auto">
          {renderSeekbar(settings.seekbarStyle)}
          <div className="flex justify-between text-[11px] tabular-nums text-white/70 mt-1">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {renderTransport(settings.nowPlayingDesign)}

        <div className="w-full max-w-md mx-auto flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => setShowControlsSheet(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-medium"
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>{settings.playbackSpeed}x</span>
            {sleepMinutesLeft !== null && (
              <span className="ml-1 am-accent-text">· {sleepMinutesLeft}m</span>
            )}
          </button>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={onOpenEq} className="p-2 rounded-full bg-white/10 hover:bg-white/15" title="15-Band EQ">
              <SlidersHorizontal className="w-4 h-4" />
            </button>
            <button type="button" onClick={onOpenJam} className="p-2 rounded-full bg-white/10 hover:bg-white/15" title="Jam Together">
              <Radio className="w-4 h-4" />
            </button>
            <button type="button" onClick={onOpenShare} className="p-2 rounded-full bg-white/10 hover:bg-white/15" title="Share Card">
              <Share2 className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => setTab(tab === 'queue' ? 'art' : 'queue')} className="p-2 rounded-full bg-white/10 hover:bg-white/15" title="Queue">
              <ListMusic className="w-4 h-4" />
            </button>
          </div>
        </div>
      </footer>

      {/* Audio Controls Popover (Speed / Sleep Timer / Normalization / Style quick pick) */}
      {showControlsSheet && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 backdrop-blur-sm p-0 md:p-6" onClick={() => setShowControlsSheet(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[28px] md:rounded-[28px] p-5 border flex flex-col gap-4"
            style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border-strong)', color: 'var(--am-text)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Audio &amp; Player Controls</h3>
              <button type="button" onClick={() => setShowControlsSheet(false)} className="p-1.5 rounded-full hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <div className="text-xs font-semibold mb-2" style={{ color: 'var(--am-text-muted)' }}>Playback Speed</div>
              <div className="flex flex-wrap gap-1.5">
                {[0.75, 1, 1.25, 1.5, 2].map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => onUpdateSettings({ playbackSpeed: sp })}
                    className="px-3 py-1.5 rounded-full text-xs font-bold"
                    style={
                      settings.playbackSpeed === sp
                        ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' }
                        : { background: 'var(--am-surface-high)' }
                    }
                  >
                    {sp}x
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold mb-2 flex items-center gap-1.5" style={{ color: 'var(--am-text-muted)' }}>
                <Timer className="w-3.5 h-3.5" /> Sleep Timer
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[null, 5, 15, 30, 45, 60].map((m) => (
                  <button
                    key={String(m)}
                    type="button"
                    onClick={() => onSetSleepTimer(m)}
                    className="px-3 py-1.5 rounded-full text-xs font-bold"
                    style={
                      sleepMinutesLeft === m || (m === null && sleepMinutesLeft === null)
                        ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' }
                        : { background: 'var(--am-surface-high)' }
                    }
                  >
                    {m === null ? 'Off' : `${m}m`}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span>Loudness Normalization</span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ loudnessNormalization: !settings.loudnessNormalization })}
                className="px-3 py-1 rounded-full text-xs font-bold"
                style={
                  settings.loudnessNormalization
                    ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' }
                    : { background: 'var(--am-surface-high)' }
                }
              >
                {settings.loudnessNormalization ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Signal Path Dialog */}
      {showSignalPath && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4" onClick={() => setShowSignalPath(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[26px] p-5 border flex flex-col gap-3"
            style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border-strong)', color: 'var(--am-text)' }}
          >
            <div className="flex items-center gap-2 font-bold">
              <Info className="w-4 h-4 am-accent-text" /> Audio Signal Path
            </div>
            <div className="text-xs flex flex-col gap-2" style={{ color: 'var(--am-text-muted)' }}>
              <div className="flex justify-between"><span>Source</span><span className="font-semibold text-[var(--am-text)] uppercase">{track.source}</span></div>
              <div className="flex justify-between"><span>Quality</span><span className="font-semibold am-accent-text">{track.quality || 'HD'}</span></div>
              <div className="flex justify-between"><span>Web Audio DSP</span><span className="font-semibold text-[var(--am-text)]">{audioEngine.isAttached() ? 'Active' : 'Direct Stream'}</span></div>
              <div className="flex justify-between"><span>Sample Rate</span><span className="font-semibold text-[var(--am-text)]">{audioEngine.getSampleRate()} Hz</span></div>
              <div className="flex justify-between"><span>15-Band EQ</span><span className="font-semibold text-[var(--am-text)]">{settings.eqEnabled ? settings.eqPresetName : 'Bypassed'}</span></div>
              <div className="flex justify-between"><span>Normalizer</span><span className="font-semibold text-[var(--am-text)]">{settings.loudnessNormalization ? 'On (-14 LUFS target)' : 'Off'}</span></div>
            </div>
            <button type="button" onClick={() => setShowSignalPath(false)} className="mt-2 py-2 rounded-2xl text-xs font-bold am-accent-bg">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
