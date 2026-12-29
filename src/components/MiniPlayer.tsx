import {
  Heart,
  ListMusic,
  Mic2,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { RepeatMode, Track } from '../types';
import { formatTime } from '../lib/musicApi';

interface MiniPlayerProps {
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  liked: boolean;
  liquidGlass: boolean;
  miniLyricText: string;
  showMiniLyrics: boolean;
  jamConnected: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: () => void;
  onExpand: (tab?: 'art' | 'lyrics' | 'queue') => void;
  onOpenEq: () => void;
  onOpenJam: () => void;
}

export function MiniPlayer({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  shuffle,
  repeatMode,
  liked,
  liquidGlass,
  miniLyricText,
  showMiniLyrics,
  jamConnected,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onExpand,
  onOpenEq,
  onOpenJam,
}: MiniPlayerProps) {
  if (!track) return null;
  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <>
      {/* Mobile floating mini player right above bottom nav */}
      <div
        onClick={() => onExpand('art')}
        className={`md:hidden fixed left-3 right-3 z-30 rounded-[22px] overflow-hidden cursor-pointer ${
          liquidGlass ? 'am-glass' : 'border shadow-2xl'
        }`}
        style={{
          bottom: 'calc(var(--safe-bottom) + 74px)',
          ...(liquidGlass ? {} : { background: 'var(--am-surface-high)', borderColor: 'var(--am-border-strong)' }),
        }}
      >
        <div className="flex items-center gap-3 px-2.5 py-2">
          <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0 am-surface-highest flex items-center justify-center">
            {track.artworkUrl ? (
              <img src={track.artworkUrl} alt={track.title} className="w-full h-full object-cover" />
            ) : (
              <span className="text-xs font-extrabold am-accent-text">AM</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold truncate">{track.title}</div>
            <div className="text-[11px] truncate" style={{ color: showMiniLyrics && miniLyricText ? 'var(--am-accent)' : 'var(--am-text-muted)' }}>
              {showMiniLyrics && miniLyricText ? miniLyricText : track.artist}
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleLike();
            }}
            className="p-2 rounded-full"
            aria-label="Like"
          >
            <Heart
              className="w-4 h-4"
              style={{ color: liked ? 'var(--am-accent)' : 'var(--am-text-muted)', fill: liked ? 'var(--am-accent)' : 'none' }}
            />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePlay();
            }}
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 am-accent-bg active:scale-95 transition-transform"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
        </div>
        <div className="h-[2.5px] w-full bg-white/10">
          <div className="h-full transition-all duration-150" style={{ width: `${pct}%`, background: 'var(--am-accent)' }} />
        </div>
      </div>

      {/* Desktop full-width dock */}
      <footer
        className="hidden md:flex items-center justify-between gap-4 h-[86px] px-5 border-t shrink-0 z-20"
        style={{ background: 'var(--am-surface-lowest)', borderColor: 'var(--am-border)' }}
      >
        {/* Left: track info */}
        <div className="flex items-center gap-3 w-[29%] min-w-0">
          <button
            type="button"
            onClick={() => onExpand('art')}
            className="w-14 h-14 rounded-xl overflow-hidden shrink-0 am-surface-high flex items-center justify-center hover:scale-[1.03] transition-transform"
          >
            {track.artworkUrl ? (
              <img src={track.artworkUrl} alt={track.title} className="w-full h-full object-cover" />
            ) : (
              <span className="font-extrabold text-sm am-accent-text">AM</span>
            )}
          </button>
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onExpand('art')}
              className="block text-sm font-semibold truncate hover:underline text-left max-w-full"
            >
              {track.title}
            </button>
            <div className="text-xs truncate" style={{ color: 'var(--am-text-muted)' }}>
              {track.artist}
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span
                className="text-[10px] px-1.5 py-[1px] rounded-full font-semibold"
                style={{ background: 'rgba(var(--am-accent-rgb), 0.16)', color: 'var(--am-accent)' }}
              >
                {track.quality || (track.source === 'local' ? 'LOCAL' : 'HD')}
              </span>
              {showMiniLyrics && miniLyricText ? (
                <span className="text-[10px] truncate am-accent-text">{miniLyricText}</span>
              ) : null}
            </div>
          </div>
          <button type="button" onClick={onToggleLike} className="p-2 rounded-full hover:bg-white/5" aria-label="Like">
            <Heart
              className="w-4 h-4"
              style={{ color: liked ? 'var(--am-accent)' : 'var(--am-text-muted)', fill: liked ? 'var(--am-accent)' : 'none' }}
            />
          </button>
        </div>

        {/* Center: transport + seek */}
        <div className="flex flex-col items-center gap-1.5 w-[42%] max-w-xl">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onToggleShuffle}
              className="p-1.5 rounded-full hover:bg-white/5"
              style={{ color: shuffle ? 'var(--am-accent)' : 'var(--am-text-muted)' }}
              title="Shuffle"
            >
              <Shuffle className="w-4 h-4" />
            </button>
            <button type="button" onClick={onPrev} className="p-1.5 rounded-full hover:bg-white/5" title="Previous">
              <SkipBack className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              className="w-10 h-10 rounded-full flex items-center justify-center am-accent-bg hover:scale-105 active:scale-95 transition-transform shadow-md"
              title="Play/Pause"
            >
              {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
            </button>
            <button type="button" onClick={onNext} className="p-1.5 rounded-full hover:bg-white/5" title="Next">
              <SkipForward className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onCycleRepeat}
              className="p-1.5 rounded-full hover:bg-white/5"
              style={{ color: repeatMode !== 'off' ? 'var(--am-accent)' : 'var(--am-text-muted)' }}
              title="Repeat"
            >
              {repeatMode === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </button>
          </div>
          <div className="w-full flex items-center gap-2.5 text-[11px] tabular-nums" style={{ color: 'var(--am-text-muted)' }}>
            <span className="w-9 text-right">{formatTime(currentTime)}</span>
            <input
              type="range"
              className="am-range flex-1"
              min={0}
              max={Math.max(1, duration)}
              step={0.1}
              value={Math.min(currentTime, Math.max(1, duration))}
              onChange={(e) => onSeek(Number(e.target.value))}
            />
            <span className="w-9">{formatTime(duration)}</span>
          </div>
        </div>

        {/* Right: tools & volume */}
        <div className="flex items-center justify-end gap-1.5 w-[29%]">
          <button
            type="button"
            onClick={() => onExpand('lyrics')}
            className="p-2 rounded-full hover:bg-white/5"
            style={{ color: 'var(--am-text-muted)' }}
            title="Lyrics"
          >
            <Mic2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenEq}
            className="p-2 rounded-full hover:bg-white/5"
            style={{ color: 'var(--am-text-muted)' }}
            title="15-Band Equalizer"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenJam}
            className={`p-2 rounded-full hover:bg-white/5 ${jamConnected ? 'am-accent-text' : ''}`}
            style={jamConnected ? undefined : { color: 'var(--am-text-muted)' }}
            title="AshharMusic Jam"
          >
            <Radio className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onExpand('queue')}
            className="p-2 rounded-full hover:bg-white/5"
            style={{ color: 'var(--am-text-muted)' }}
            title="Queue"
          >
            <ListMusic className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 rounded-full hover:bg-white/5"
            style={{ color: 'var(--am-text-muted)' }}
            title="Mute"
          >
            {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <input
            type="range"
            className="am-range w-24"
            min={0}
            max={1}
            step={0.01}
            value={muted ? 0 : volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
          />
        </div>
      </footer>
    </>
  );
}
