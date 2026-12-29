import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Sparkles, X } from 'lucide-react';
import { PlayLogEntry } from '../types';
import { renderWrappedVerdictCard } from '../lib/shareCard';

interface WrappedModalProps {
  open: boolean;
  playLog: PlayLogEntry[];
  onClose: () => void;
}

export function WrappedModal({ open, playLog, onClose }: WrappedModalProps) {
  const [slide, setSlide] = useState(0);
  const [saving, setSaving] = useState(false);

  const stats = useMemo(() => {
    const songCounts = new Map<string, { title: string; artist: string; art: string; count: number }>();
    const artistCounts = new Map<string, { name: string; count: number }>();
    let totalSec = 0;
    const hours = new Array(24).fill(0);

    for (const entry of playLog) {
      totalSec += entry.durationListenedSec || entry.track.durationSec || 0;
      hours[new Date(entry.playedAt).getHours()] += 1;
      const sk = entry.track.id;
      const prevSong = songCounts.get(sk);
      songCounts.set(sk, {
        title: entry.track.title,
        artist: entry.track.artist,
        art: entry.track.artworkUrl,
        count: (prevSong?.count || 0) + 1,
      });
      const mainArtist = entry.track.artist.split(',')[0].trim() || 'Artist';
      const prevArt = artistCounts.get(mainArtist);
      artistCounts.set(mainArtist, { name: mainArtist, count: (prevArt?.count || 0) + 1 });
    }

    const topSongs = [...songCounts.values()].sort((a, b) => b.count - a.count).slice(0, 5);
    const topArtists = [...artistCounts.values()].sort((a, b) => b.count - a.count).slice(0, 5);
    const peakHour = hours.indexOf(Math.max(...hours));
    const archetype =
      peakHour >= 22 || peakHour <= 4
        ? 'Night Owl Curator'
        : artistCounts.size >= 10
          ? 'Genre Explorer'
          : playLog.length >= 25
            ? 'Repeat Devotee'
            : 'Fresh Listener';
    return {
      totalPlays: playLog.length,
      totalMinutes: Math.max(1, Math.round(totalSec / 60)),
      topSongs,
      topArtists,
      uniqueArtists: artistCounts.size,
      peakHour,
      archetype,
    };
  }, [playLog]);

  if (!open) return null;

  const slides = [
    {
      bg: 'from-emerald-950 via-[#090d0b] to-black',
      kicker: 'ASHHARMUSIC WRAPPED',
      title: 'Your Sound Story',
      body: 'Every replay, midnight vibe, and favorite artist — compiled straight from your listening log.',
    },
    {
      bg: 'from-cyan-950 via-[#070b10] to-black',
      kicker: 'LISTENING TIME',
      title: `${stats.totalMinutes} Minutes`,
      body: `${stats.totalPlays} total plays across ${stats.uniqueArtists} unique artists.`,
    },
    {
      bg: 'from-violet-950 via-[#0c0714] to-black',
      kicker: 'MOST PLAYED SONG',
      title: stats.topSongs[0]?.title || 'Start playing songs!',
      body: stats.topSongs[0] ? `${stats.topSongs[0].artist} · ${stats.topSongs[0].count} plays` : 'Play a few tracks and check back.',
      art: stats.topSongs[0]?.art,
    },
    {
      bg: 'from-fuchsia-950 via-[#120714] to-black',
      kicker: 'TOP 5 SONGS',
      title: 'Your Heavy Rotation',
      list: stats.topSongs.map((s, i) => `${i + 1}. ${s.title} (${s.count}×)`),
    },
    {
      bg: 'from-amber-950 via-[#120b05] to-black',
      kicker: 'TOP ARTIST',
      title: stats.topArtists[0]?.name || 'Discovering…',
      body: stats.topArtists[0] ? `${stats.topArtists[0].count} plays in your rotation` : 'Your #1 artist appears here after a few listens.',
    },
    {
      bg: 'from-teal-950 via-[#071110] to-black',
      kicker: 'TOP 5 ARTISTS',
      title: 'Voices You Loved',
      list: stats.topArtists.map((a, i) => `${i + 1}. ${a.name} (${a.count}×)`),
    },
    {
      bg: 'from-indigo-950 via-[#080914] to-black',
      kicker: 'YOUR ARCHETYPE',
      title: stats.archetype,
      body: `Peak listening hour: ${String(stats.peakHour).padStart(2, '0')}:00.`,
    },
    {
      bg: 'from-emerald-950 via-[#09120e] to-violet-950',
      kicker: 'FINAL VERDICT',
      title: 'Share Your Wrapped',
      verdict: true,
    },
  ];

  const current = slides[slide];

  const handleDownloadVerdict = async () => {
    setSaving(true);
    const dataUrl = await renderWrappedVerdictCard({
      totalPlays: stats.totalPlays,
      totalMinutes: stats.totalMinutes,
      topSong: stats.topSongs[0]?.title || 'AshharMusic Mix',
      topArtist: stats.topArtists[0]?.name || 'Various Artists',
      archetype: stats.archetype,
    });
    if (dataUrl) {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = 'AshharMusic-Wrapped.png';
      a.click();
    }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex items-center justify-center">
      <div className={`relative w-full h-full md:max-w-md md:h-[88vh] md:rounded-[32px] overflow-hidden bg-gradient-to-br ${current.bg} text-white flex flex-col justify-between p-6 border border-white/10`}>
        {/* Story progress */}
        <div>
          <div className="flex gap-1 mb-5">
            {slides.map((_, i) => (
              <div key={i} className="h-1 flex-1 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: i <= slide ? '100%' : '0%', background: 'var(--am-accent)' }}
                />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-widest uppercase am-accent-text">
              <Sparkles className="w-3.5 h-3.5" /> {current.kicker}
            </span>
            <button type="button" onClick={onClose} className="p-2 rounded-full bg-white/10 hover:bg-white/20" aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center slide content */}
        <div className="my-auto flex flex-col items-center text-center gap-4 px-2">
          {current.art && (
            <img src={current.art} alt="" className="w-44 h-44 rounded-3xl object-cover shadow-2xl border border-white/20" />
          )}
          <h2 className="text-3xl md:text-4xl font-extrabold leading-tight">{current.title}</h2>
          {current.body && <p className="text-sm text-white/75 max-w-xs leading-relaxed">{current.body}</p>}
          {current.list && (
            <div className="w-full flex flex-col gap-2 text-left mt-2">
              {current.list.length > 0 ? (
                current.list.map((row, i) => (
                  <div key={i} className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/10 text-sm font-semibold">
                    {row}
                  </div>
                ))
              ) : (
                <div className="text-sm text-white/60 text-center">Play a few songs first to populate this slide!</div>
              )}
            </div>
          )}
          {current.verdict && (
            <button
              type="button"
              onClick={handleDownloadVerdict}
              disabled={saving}
              className="mt-4 px-6 py-3 rounded-full text-sm font-bold flex items-center gap-2 am-accent-bg shadow-xl"
            >
              <Download className="w-4 h-4" /> {saving ? 'Rendering PNG…' : 'Download Wrapped Card'}
            </button>
          )}
        </div>

        {/* Footer nav */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            disabled={slide === 0}
            onClick={() => setSlide((s) => Math.max(0, s - 1))}
            className="px-4 py-2 rounded-full bg-white/10 disabled:opacity-30 text-xs font-semibold flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" /> Back
          </button>
          <span className="text-xs text-white/60 tabular-nums">{slide + 1} / {slides.length}</span>
          <button
            type="button"
            disabled={slide === slides.length - 1}
            onClick={() => setSlide((s) => Math.min(slides.length - 1, s + 1))}
            className="px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1 am-accent-bg disabled:opacity-30"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
