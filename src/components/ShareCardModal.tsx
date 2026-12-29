import { useEffect, useState } from 'react';
import { Check, Download, Share2, X } from 'lucide-react';
import { LyricLine, Track } from '../types';
import { SHARE_CARD_THEMES, ShareCardThemeId, renderShareCardDataUrl } from '../lib/shareCard';

interface ShareCardModalProps {
  open: boolean;
  track: Track | null;
  lyrics: LyricLine[];
  plainLyrics: string[];
  onClose: () => void;
}

export function ShareCardModal({ open, track, lyrics, plainLyrics, onClose }: ShareCardModalProps) {
  const [themeId, setThemeId] = useState<ShareCardThemeId>('emerald');
  const [mode, setMode] = useState<'cover' | 'lyrics'>('cover');
  const [selectedLines, setSelectedLines] = useState<number[]>([]);
  const [previewUrl, setPreviewUrl] = useState('');
  const [loading, setLoading] = useState(false);

  const availableLines = lyrics.length > 0 ? lyrics.map((l) => l.text) : plainLyrics;

  useEffect(() => {
    if (!open) {
      setSelectedLines([]);
      setMode('cover');
    }
  }, [open, track?.id]);

  useEffect(() => {
    if (!open || !track) return;
    let active = true;
    setLoading(true);
    const lines = mode === 'lyrics' ? selectedLines.sort((a, b) => a - b).map((i) => availableLines[i]).filter(Boolean) : [];
    renderShareCardDataUrl(track, { themeId, lyricsLines: lines }).then((url) => {
      if (active) {
        setPreviewUrl(url);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [open, track, themeId, mode, selectedLines]);

  if (!open || !track) return null;

  const toggleLine = (idx: number) => {
    setSelectedLines((prev) => {
      if (prev.includes(idx)) return prev.filter((i) => i !== idx);
      if (prev.length >= 5) return [...prev.slice(1), idx];
      return [...prev, idx];
    });
  };

  const handleDownload = () => {
    if (!previewUrl) return;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = `AshharMusic-${track.title.replace(/[^a-z0-9-_]/gi, '_')}.png`;
    a.click();
  };

  const handleShare = async () => {
    if (!previewUrl) return;
    try {
      const res = await fetch(previewUrl);
      const blob = await res.blob();
      const file = new File([blob], 'AshharMusic-Card.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: track.title,
          text: `${track.title} — ${track.artist} on AshharMusic`,
        });
        return;
      }
    } catch {
      // fall through
    }
    handleDownload();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 backdrop-blur-sm p-0 md:p-4">
      <div
        className="w-full max-w-4xl max-h-[92vh] rounded-t-[28px] md:rounded-[28px] border flex flex-col overflow-hidden shadow-2xl"
        style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border-strong)' }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--am-border)' }}>
          <div>
            <h2 className="font-bold text-base">Share Card Studio</h2>
            <p className="text-xs" style={{ color: 'var(--am-text-muted)' }}>
              1080×1350 Instagram/Story ready PNG card
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          {/* Preview */}
          <div className="flex flex-col items-center gap-3">
            <div className="w-full max-w-[300px] aspect-[4/5] rounded-2xl overflow-hidden border relative am-surface-lowest" style={{ borderColor: 'var(--am-border)' }}>
              {previewUrl ? (
                <img src={previewUrl} alt="Share card preview" className={`w-full h-full object-cover transition-opacity ${loading ? 'opacity-60' : 'opacity-100'}`} />
              ) : null}
            </div>
            <div className="flex gap-2 w-full max-w-[300px]">
              <button
                type="button"
                onClick={handleDownload}
                className="flex-1 py-2.5 rounded-2xl text-sm font-semibold flex items-center justify-center gap-1.5 border"
                style={{ background: 'var(--am-surface-high)', borderColor: 'var(--am-border)' }}
              >
                <Download className="w-4 h-4" /> Save PNG
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="flex-1 py-2.5 rounded-2xl text-sm font-semibold flex items-center justify-center gap-1.5 am-accent-bg"
              >
                <Share2 className="w-4 h-4" /> Share
              </button>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-col gap-4">
            <div className="flex gap-2 p-1 rounded-2xl border" style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}>
              <button
                type="button"
                onClick={() => setMode('cover')}
                className="flex-1 py-2 rounded-xl text-xs font-bold transition-all"
                style={mode === 'cover' ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' } : { color: 'var(--am-text-muted)' }}
              >
                Song Card
              </button>
              <button
                type="button"
                onClick={() => setMode('lyrics')}
                className="flex-1 py-2 rounded-xl text-xs font-bold transition-all"
                style={mode === 'lyrics' ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' } : { color: 'var(--am-text-muted)' }}
              >
                Lyrics Card ({availableLines.length})
              </button>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--am-text-muted)' }}>
                Card Theme
              </div>
              <div className="flex flex-wrap gap-2">
                {SHARE_CARD_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border"
                    style={
                      themeId === t.id
                        ? { borderColor: t.accent, background: `${t.accent}22` }
                        : { borderColor: 'var(--am-border)', background: 'var(--am-surface-low)' }
                    }
                  >
                    <span className="w-3.5 h-3.5 rounded-full" style={{ background: t.accent }} />
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {mode === 'lyrics' && (
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--am-text-muted)' }}>
                  Pick up to 5 lyric lines ({selectedLines.length}/5)
                </div>
                {availableLines.length === 0 ? (
                  <div className="text-xs p-4 rounded-2xl border" style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)', color: 'var(--am-text-muted)' }}>
                    Lyrics not available for this song yet. Switch to Song Card mode to share the cover!
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto flex flex-col gap-1.5 pr-1">
                    {availableLines.map((line, i) => {
                      const picked = selectedLines.includes(i);
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => toggleLine(i)}
                          className="flex items-center justify-between gap-2 text-left px-3 py-2 rounded-xl border text-xs transition-all"
                          style={
                            picked
                              ? { borderColor: 'var(--am-accent)', background: 'rgba(var(--am-accent-rgb), 0.14)' }
                              : { borderColor: 'var(--am-border)', background: 'var(--am-surface-low)' }
                          }
                        >
                          <span className="leading-snug">{line}</span>
                          {picked && <Check className="w-3.5 h-3.5 shrink-0 am-accent-text" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
