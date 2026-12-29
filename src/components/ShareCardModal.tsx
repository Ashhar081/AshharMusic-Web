import { useEffect, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';
import { Track } from '../types';
import { renderShareCardDataUrl } from '../lib/shareCard';

interface ShareCardModalProps {
  track: Track | null;
  onClose: () => void;
}

export function ShareCardModal({ track, onClose }: ShareCardModalProps) {
  const [dataUrl, setDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!track) return;
    let active = true;
    setDataUrl('');
    setCopied(false);
    renderShareCardDataUrl(track).then((url) => {
      if (active) setDataUrl(url);
    });
    return () => {
      active = false;
    };
  }, [track]);

  if (!track) return null;

  const shareUrl = `https://ashhar081.github.io/AshharMusic-Releases/?song=${encodeURIComponent(track.title)}&artist=${encodeURIComponent(track.artist)}`;

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `AshharMusic-${track.title.replace(/[^a-zA-Z0-9]+/g, '_')}.png`;
    a.click();
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${track.title} — ${track.artist}`,
          text: `Listen to ${track.title} by ${track.artist} on AshharMusic`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Share song card"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#0F1311] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Share Song Card</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/5 text-white transition hover:bg-white/15"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#1ED760]/25 bg-[#070908]">
          {dataUrl ? (
            <img src={dataUrl} alt={`${track.title} share card`} className="w-full" />
          ) : (
            <div className="flex aspect-[4/5] items-center justify-center text-sm text-[#9BB0A3]">
              Generating card…
            </div>
          )}
        </div>

        <div className="mt-4 flex gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!dataUrl}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#1ED760] px-4 text-sm font-bold text-[#070908] transition hover:brightness-110 disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Save PNG
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            {copied ? 'Link Copied' : 'Share Link'}
          </button>
        </div>
      </div>
    </div>
  );
}
