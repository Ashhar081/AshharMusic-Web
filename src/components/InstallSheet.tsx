import { Download, Monitor, Share, Smartphone, PlusSquare, CheckCircle2, ExternalLink, X } from 'lucide-react';

interface InstallSheetProps {
  open: boolean;
  canInstall: boolean;
  onClose: () => void;
  onInstall: () => void;
}

export function InstallSheet({ open, canInstall, onClose, onInstall }: InstallSheetProps) {
  if (!open) return null;
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  const canInstallPwa = canInstall;
  const onPromptInstall = onInstall;

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 backdrop-blur-sm p-0 md:p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-t-[28px] md:rounded-[28px] border p-4 md:p-6 shadow-2xl"
        style={{ background: 'var(--am-bg)', borderColor: 'var(--am-border-strong)' }}
      >
        <div className="flex justify-end mb-2">
          <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="mx-auto max-w-4xl space-y-6 pb-4">
      <div className="rounded-3xl border border-[#1ED760]/25 bg-gradient-to-br from-[#0F2418] via-[#0F1311] to-[#0A0D0B] p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-4">
          <img
            src="./icons/icon-192.png"
            alt="AshharMusic icon"
            className="h-16 w-16 rounded-2xl border border-[#1ED760]/40 shadow-lg"
          />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Install AshharMusic
            </h1>
            <p className="mt-1 text-sm text-[#9BB0A3]">
              Run AshharMusic as a standalone app on Windows, macOS, Linux, or iPhone Home Screen — fast, fullscreen, no browser bar.
            </p>
          </div>
          {isStandalone ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-[#1ED760]/40 bg-[#1ED760]/15 px-4 py-2 text-sm font-semibold text-[#1ED760]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Installed on this device
            </span>
          ) : canInstallPwa ? (
            <button
              type="button"
              onClick={onPromptInstall}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#1ED760] px-6 py-2.5 text-sm font-bold text-[#070908] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Install Desktop App
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* iPhone / iPad Safari Card */}
        <section
          className={`rounded-2xl border p-6 ${
            isIos ? 'border-[#1ED760]/60 bg-[#112118]' : 'border-white/10 bg-[#0F1311]'
          }`}
        >
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1ED760]/15 text-[#1ED760]">
              <Smartphone className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-white">iPhone &amp; iPad (Safari)</h2>
              <p className="text-xs text-[#9BB0A3]">Shortcut app on your Home Screen</p>
            </div>
          </div>
          <ol className="space-y-3 text-sm text-[#DCE6DF]">
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1ED760] text-xs font-bold text-[#070908]">
                1
              </span>
              <span>Open this page in <strong>Safari</strong> on your iPhone or iPad.</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1ED760] text-xs font-bold text-[#070908]">
                2
              </span>
              <span className="flex flex-wrap items-center gap-1.5">
                Tap the <strong>Share</strong> icon
                <Share className="inline h-4 w-4 text-[#1ED760]" aria-hidden="true" />
                at the bottom of Safari.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1ED760] text-xs font-bold text-[#070908]">
                3
              </span>
              <span className="flex flex-wrap items-center gap-1.5">
                Scroll down, tap <strong>Add to Home Screen</strong>
                <PlusSquare className="inline h-4 w-4 text-[#1ED760]" aria-hidden="true" />
                and confirm <strong>Add</strong>.
              </span>
            </li>
          </ol>
          <p className="mt-4 rounded-xl bg-black/30 p-3 text-xs text-[#9BB0A3]">
            AshharMusic launches with the AM icon, obsidian fullscreen UI, safe-area support, and lockscreen play/pause controls.
          </p>
        </section>

        {/* Desktop App Card */}
        <section className="rounded-2xl border border-white/10 bg-[#0F1311] p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1ED760]/15 text-[#1ED760]">
              <Monitor className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-white">Windows, macOS &amp; Linux</h2>
              <p className="text-xs text-[#9BB0A3]">Desktop app window + keyboard shortcuts</p>
            </div>
          </div>
          <ol className="space-y-3 text-sm text-[#DCE6DF]">
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1ED760] text-xs font-bold text-[#070908]">
                1
              </span>
              <span>In <strong>Chrome, Edge, or Brave</strong>, click the <strong>Install</strong> icon inside the address bar (or the green button above).</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1ED760] text-xs font-bold text-[#070908]">
                2
              </span>
              <span>On <strong>macOS Safari</strong>: click <strong>File → Add to Dock</strong>.</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1ED760] text-xs font-bold text-[#070908]">
                3
              </span>
              <span>Enjoy media keys, drag-and-drop MP3/FLAC playback, and offline shell caching.</span>
            </li>
          </ol>
          <div className="mt-4 flex flex-wrap gap-2 text-xs text-[#9BB0A3]">
            <span className="rounded-lg bg-white/5 px-2.5 py-1"><kbd className="font-semibold text-white">Space</kbd> Play/Pause</span>
            <span className="rounded-lg bg-white/5 px-2.5 py-1"><kbd className="font-semibold text-white">Ctrl+K</kbd> Search</span>
            <span className="rounded-lg bg-white/5 px-2.5 py-1"><kbd className="font-semibold text-white">L</kbd> Lyrics</span>
            <span className="rounded-lg bg-white/5 px-2.5 py-1"><kbd className="font-semibold text-white">M</kbd> Mute</span>
          </div>
        </section>
      </div>

      {/* Android & Telegram Links */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0F1311] p-5">
        <div>
          <h3 className="font-bold text-white">Want the full Android App?</h3>
          <p className="text-xs text-[#9BB0A3]">Hi-Res audio, Live Jam rooms, voice chat, and background playback on Android.</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <a
            href="https://github.com/Ashhar081/AshharMusic-Releases/releases/latest"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1ED760] px-5 py-2 text-sm font-bold text-[#070908] transition hover:brightness-110"
          >
            Download APK
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
          <a
            href="https://t.me/Ashharmusic"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            @Ashharmusic
          </a>
        </div>
      </div>
      </div>
      </div>
    </div>
  );
}
