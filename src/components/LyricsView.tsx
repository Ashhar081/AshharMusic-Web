import { useEffect, useRef } from 'react';
import { Mic2, Music2 } from 'lucide-react';
import { LyricLine, Track } from '../types';

interface LyricsViewProps {
  track: Track | null;
  synced: LyricLine[];
  plain: string[];
  loading: boolean;
  currentTime: number;
  onSeek: (sec: number) => void;
}

export function LyricsView({ track, synced, plain, loading, currentTime, onSeek }: LyricsViewProps) {
  const activeRef = useRef<HTMLButtonElement | null>(null);
  let activeIndex = -1;
  for (let i = 0; i < synced.length; i++) {
    if (currentTime >= synced[i].timeSec) activeIndex = i;
    else break;
  }

  useEffect(() => {
    if (activeRef.current) {
      activeRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeIndex]);

  if (!track) {
    return (
      <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded-3xl border border-white/10 bg-[#0F1311] p-8 text-center">
        <Mic2 className="mb-3 h-10 w-10 text-[#1ED760]" aria-hidden="true" />
        <h2 className="text-xl font-bold text-white">No song playing</h2>
        <p className="mt-1 max-w-sm text-sm text-[#9BB0A3]">
          Play any track from Home, Search, or your Local Music library to see real-time synced lyrics.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl pb-12">
      <div className="mb-6 flex items-center gap-4 rounded-2xl border border-[#1ED760]/20 bg-gradient-to-r from-[#12261B] to-[#0F1311] p-4">
        {track.artworkUrl ? (
          <img src={track.artworkUrl} alt="" className="h-14 w-14 rounded-xl object-cover" />
        ) : (
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#1ED760]/15 text-[#1ED760]">
            <Music2 className="h-6 w-6" aria-hidden="true" />
          </div>
        )}
        <div className="min-w-0">
          <h2 className="truncate text-lg font-bold text-white">{track.title}</h2>
          <p className="truncate text-sm text-[#9BB0A3]">{track.artist}</p>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4 px-2 py-8">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-7 w-3/4 animate-pulse rounded-lg bg-white/10" />
          ))}
        </div>
      ) : synced.length > 0 ? (
        <div className="space-y-3 px-2">
          {synced.map((line, idx) => {
            const isActive = idx === activeIndex;
            const isPast = idx < activeIndex;
            return (
              <button
                key={`${line.timeSec}-${idx}`}
                ref={isActive ? activeRef : null}
                type="button"
                onClick={() => onSeek(line.timeSec)}
                className={`block w-full cursor-pointer rounded-xl px-3 py-2 text-left text-2xl font-bold leading-snug transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1ED760] sm:text-3xl ${
                  isActive
                    ? 'scale-[1.01] text-[#1ED760]'
                    : isPast
                      ? 'text-white/45 hover:text-white/80'
                      : 'text-white/75 hover:text-white'
                }`}
              >
                {line.text}
              </button>
            );
          })}
        </div>
      ) : plain.length > 0 ? (
        <div className="space-y-3 px-2 text-lg font-medium leading-relaxed text-[#DCE6DF]">
          {plain.map((line, idx) => (
            <p key={idx}>{line}</p>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-[#0F1311] p-8 text-center">
          <p className="text-base font-semibold text-white">Lyrics are not available for this track yet.</p>
          <p className="mt-1 text-xs text-[#9BB0A3]">Try searching another version or enjoy listening.</p>
        </div>
      )}
    </div>
  );
}
