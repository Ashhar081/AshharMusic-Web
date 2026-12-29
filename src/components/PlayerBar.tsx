import {
  Heart,
  ListMusic,
  Mic2,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { RepeatMode, Track } from '../types';
import { formatTime } from '../lib/musicApi';

interface PlayerBarProps {
  track: Track | null;
  isPlaying: boolean;
  isLiked: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  lyricsOpen: boolean;
  queueOpen: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onVolume: (v: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: () => void;
  onToggleLyrics: () => void;
  onToggleQueue: () => void;
  onShare: () => void;
}

export function PlayerBar(props: PlayerBarProps) {
  const { track, isPlaying, isLiked, currentTime, duration, volume, muted, shuffle, repeat, lyricsOpen, queueOpen } = props;
  const maxDur = duration > 0 ? duration : track?.durationSec || 0;

  return (
    <footer
      className="relative z-30 border-t border-white/10 bg-[#0B0E0C]/95 backdrop-blur-xl"
      style={{ paddingBottom: 'var(--safe-bottom)' }}
    >
      <div className="flex flex-col gap-2 px-3 py-2.5 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)] md:items-center md:gap-4 md:px-5 md:py-3">
        {/* Track info */}
        <div className="flex min-w-0 items-center justify-between gap-3 md:justify-start">
          <div className="flex min-w-0 items-center gap-3">
            {track?.artworkUrl ? (
              <img src={track.artworkUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#171D1A] text-[#1ED760]">
                <Music2 className="h-5 w-5" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {track ? track.title : 'Ready to play'}
              </p>
              <p className="truncate text-xs text-[#9BB0A3]">
                {track ? `${track.artist}${track.quality ? ` · ${track.quality}` : ''}` : 'Pick a song or drop local MP3/FLAC'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {track && (
              <>
                <button
                  type="button"
                  onClick={props.onToggleLike}
                  aria-label={isLiked ? 'Remove from liked songs' : 'Like song'}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[#9BB0A3] transition hover:bg-white/5 hover:text-white"
                >
                  <Heart className={`h-4 w-4 ${isLiked ? 'fill-[#1ED760] text-[#1ED760]' : ''}`} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={props.onToggleLyrics}
                  aria-label="Toggle lyrics"
                  className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition hover:bg-white/5 md:hidden ${
                    lyricsOpen ? 'text-[#1ED760]' : 'text-[#9BB0A3]'
                  }`}
                >
                  <Mic2 className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={props.onTogglePlay}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#1ED760] text-[#070908] transition hover:brightness-110 md:hidden"
                >
                  {isPlaying ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5 translate-x-[1px]" aria-hidden="true" />}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Center transport (desktop full, mobile slim progress bar) */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="hidden items-center gap-3 md:flex">
            <button
              type="button"
              onClick={props.onToggleShuffle}
              aria-label="Toggle shuffle"
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition hover:bg-white/5 ${
                shuffle ? 'text-[#1ED760]' : 'text-[#9BB0A3]'
              }`}
            >
              <Shuffle className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={props.onPrev}
              aria-label="Previous track"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white transition hover:bg-white/10"
            >
              <SkipBack className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={props.onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#1ED760] text-[#070908] shadow-md transition hover:scale-105 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {isPlaying ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5 translate-x-[1px]" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={props.onNext}
              aria-label="Next track"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white transition hover:bg-white/10"
            >
              <SkipForward className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={props.onCycleRepeat}
              aria-label={`Repeat mode: ${repeat}`}
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition hover:bg-white/5 ${
                repeat !== 'off' ? 'text-[#1ED760]' : 'text-[#9BB0A3]'
              }`}
            >
              {repeat === 'one' ? <Repeat1 className="h-4 w-4" aria-hidden="true" /> : <Repeat className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
          <div className="flex w-full items-center gap-2 text-[11px] text-[#9BB0A3] tabular-nums">
            <span>{formatTime(currentTime)}</span>
            <input
              type="range"
              aria-label="Seek position"
              className="am-range flex-1"
              min={0}
              max={Math.max(1, maxDur)}
              step={0.1}
              value={Math.min(currentTime, Math.max(1, maxDur))}
              onChange={(e) => props.onSeek(Number(e.target.value))}
            />
            <span>{formatTime(maxDur)}</span>
          </div>
        </div>

        {/* Right tools (desktop) */}
        <div className="hidden items-center justify-end gap-1.5 md:flex">
          <button
            type="button"
            onClick={props.onShare}
            disabled={!track}
            aria-label="Share song card"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#9BB0A3] transition hover:bg-white/5 hover:text-white disabled:opacity-40"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={props.onToggleLyrics}
            aria-label="Toggle lyrics"
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition hover:bg-white/5 ${
              lyricsOpen ? 'text-[#1ED760]' : 'text-[#9BB0A3] hover:text-white'
            }`}
          >
            <Mic2 className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={props.onToggleQueue}
            aria-label="Toggle queue"
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition hover:bg-white/5 ${
              queueOpen ? 'text-[#1ED760]' : 'text-[#9BB0A3] hover:text-white'
            }`}
          >
            <ListMusic className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={props.onToggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#9BB0A3] transition hover:bg-white/5 hover:text-white"
          >
            {muted || volume === 0 ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
          </button>
          <input
            type="range"
            aria-label="Volume"
            className="am-range w-24"
            min={0}
            max={1}
            step={0.01}
            value={muted ? 0 : volume}
            onChange={(e) => props.onVolume(Number(e.target.value))}
          />
        </div>
      </div>
    </footer>
  );
}
