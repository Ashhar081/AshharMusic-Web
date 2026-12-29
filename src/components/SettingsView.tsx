import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Crown,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  LayoutGrid,
  Mic2,
  Palette,
  Play,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  AccountState,
  AppSettings,
  HomeSectionId,
  NowPlayingBackgroundStyle,
  NowPlayingDesign,
  PlayLogEntry,
  Playlist,
  SeekbarStyle,
  SubscriptionState,
  Track,
} from '../types';
import {
  ACCENT_PRESETS,
  APP_FONTS,
  HOME_SECTION_META,
  RELEASES_URL,
  TELEGRAM_URL,
  WEB_BUILD_LABEL,
} from '../lib/constants';
import { exportFullBackup } from '../lib/storage';

interface SettingsViewProps {
  settings: AppSettings;
  account: AccountState;
  subscription: SubscriptionState;
  likedTracks: Track[];
  playlists: Playlist[];
  playLog: PlayLogEntry[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onImportBackup: (jsonText: string) => void;
  onClearHistory: () => void;
  onOpenAccount: (tab?: 'account' | 'plans') => void;
  onOpenEq: () => void;
  onOpenInstall: () => void;
  onToast: (msg: string) => void;
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const a = sNorm * Math.min(lNorm, 1 - lNorm);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = lNorm - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

export function SettingsView({
  settings,
  account,
  subscription,
  likedTracks,
  playlists,
  playLog,
  onUpdateSettings,
  onImportBackup,
  onClearHistory,
  onOpenAccount,
  onOpenEq,
  onOpenInstall,
  onToast,
}: SettingsViewProps) {
  const [query, setQuery] = useState('');
  const [hue, setHue] = useState(141);
  const [sat, setSat] = useState(76);
  const [lit, setLit] = useState(48);
  const [presetName, setPresetName] = useState('');
  const importRef = useRef<HTMLInputElement | null>(null);

  const q = query.trim().toLowerCase();
  const match = (keywords: string) => !q || keywords.toLowerCase().includes(q);

  const customHex = hslToHex(hue, sat, lit);

  const moveSection = (id: HomeSectionId, dir: -1 | 1) => {
    const list = [...settings.homeSectionOrder];
    const idx = list.indexOf(id);
    const next = idx + dir;
    if (idx < 0 || next < 0 || next >= list.length) return;
    [list[idx], list[next]] = [list[next], list[idx]];
    onUpdateSettings({ homeSectionOrder: list });
  };

  const toggleSection = (id: HomeSectionId) => {
    const hidden = new Set(settings.hiddenHomeSections);
    if (hidden.has(id)) hidden.delete(id);
    else hidden.add(id);
    onUpdateSettings({ hiddenHomeSections: [...hidden] });
  };

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-8 py-5 pb-40 md:pb-14 flex flex-col gap-5">
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Settings</h1>
        <p className="text-xs mt-0.5" style={{ color: 'var(--am-text-muted)' }}>
          Customize every detail of AshharMusic
        </p>
      </div>

      {/* Fuzzy Search Bar */}
      <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl border" style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}>
        <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--am-text-muted)' }} />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search settings (equalizer, font, theme, accent, lyrics, jam)…"
          className="flex-1 bg-transparent text-sm outline-none"
        />
      </div>

      {/* Account & Pro */}
      {match('account login pro pass jam subscription upi plan') && (
        <section className="rounded-[24px] p-4 border flex flex-col gap-3" style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center am-accent-bg shrink-0">
                <Crown className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-sm truncate">
                  {account.signedIn ? account.name : 'AshharMusic Account & Passes'}
                </div>
                <div className="text-xs truncate" style={{ color: 'var(--am-text-muted)' }}>
                  {subscription.active
                    ? `Pro Active · ${subscription.daysRemaining}d left`
                    : subscription.jamPassActive
                      ? 'Jam Host Pass Active'
                      : 'Sign in or unlock ₹11 Pro / Jam Pass'}
                </div>
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAccount('account')}
                className="px-3.5 py-2 rounded-full text-xs font-semibold border"
                style={{ background: 'var(--am-surface-high)', borderColor: 'var(--am-border)' }}
              >
                {account.signedIn ? 'Manage' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => onOpenAccount('plans')}
                className="px-3.5 py-2 rounded-full text-xs font-bold am-accent-bg"
              >
                Passes
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Audio & Engine */}
      {match('audio equalizer eq quality 320kbps crossfade loudness normalize speed shuffle') && (
        <section className="rounded-[24px] p-4 border flex flex-col gap-3.5" style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}>
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Volume2 className="w-4 h-4 am-accent-text" /> Audio &amp; Playback Engine
          </h2>

          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold">15-Band Equalizer Studio</div>
              <div className="text-[11px]" style={{ color: 'var(--am-text-muted)' }}>
                {settings.eqEnabled ? `Active · ${settings.eqPresetName}` : 'Bypassed (tap to tune)'}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenEq}
              className="px-3.5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 am-accent-bg"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" /> Open EQ
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-sm">Preferred Stream Quality</span>
            <div className="flex gap-1.5">
              {(['320kbps', '160kbps', '96kbps'] as const).map((qOpt) => (
                <button
                  key={qOpt}
                  type="button"
                  onClick={() => onUpdateSettings({ streamingQualityPref: qOpt })}
                  className="px-2.5 py-1 rounded-full text-[11px] font-bold"
                  style={
                    settings.streamingQualityPref === qOpt
                      ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' }
                      : { background: 'var(--am-surface-high)', color: 'var(--am-text-muted)' }
                  }
                >
                  {qOpt}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm">Loudness Normalization</div>
              <div className="text-[11px]" style={{ color: 'var(--am-text-muted)' }}>Web Audio compressor (-14 LUFS leveling)</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ loudnessNormalization: !settings.loudnessNormalization })}
              className="px-3 py-1 rounded-full text-xs font-bold"
              style={
                settings.loudnessNormalization
                  ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' }
                  : { background: 'var(--am-surface-high)', color: 'var(--am-text-muted)' }
              }
            >
              {settings.loudnessNormalization ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm">Crossfade ({settings.crossfadeSec}s)</div>
              <div className="text-[11px]" style={{ color: 'var(--am-text-muted)' }}>Smooth transition duration between tracks</div>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              step={1}
              value={settings.crossfadeSec}
              onChange={(e) => onUpdateSettings({ crossfadeSec: Number(e.target.value) })}
              className="am-range w-28"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm flex items-center gap-1.5"><Shuffle className="w-3.5 h-3.5" /> Persistent Shuffle</span>
            <button
              type="button"
              onClick={() => onUpdateSettings({ persistentShuffle: !settings.persistentShuffle })}
              className="px-3 py-1 rounded-full text-xs font-bold"
              style={
                settings.persistentShuffle
                  ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' }
                  : { background: 'var(--am-surface-high)', color: 'var(--am-text-muted)' }
              }
            >
              {settings.persistentShuffle ? 'ON' : 'OFF'}
            </button>
          </div>
        </section>
      )}

      {/* Appearance & Accent Color Studio */}
      {match('appearance theme dark light amoled liquid glass accent color font bold') && (
        <section className="rounded-[24px] p-4 border flex flex-col gap-4" style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}>
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Palette className="w-4 h-4 am-accent-text" /> Appearance &amp; Color Studio
          </h2>

          <div className="flex flex-wrap gap-2 items-center justify-between">
            <span className="text-sm">Theme Mode</span>
            <div className="flex gap-1.5">
              {(['dark', 'light', 'system'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onUpdateSettings({ themeMode: m })}
                  className="px-3 py-1 rounded-full text-xs font-bold capitalize"
                  style={
                    settings.themeMode === m
                      ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' }
                      : { background: 'var(--am-surface-high)', color: 'var(--am-text-muted)' }
                  }
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                ['Pure Black AMOLED', 'amoledBlack', settings.amoledBlack],
                ['Liquid Glass', 'liquidGlass', settings.liquidGlass],
                ['Bold Font', 'boldFont', settings.boldFont],
              ] as const
            ).map(([label, key, val]) => (
              <button
                key={key}
                type="button"
                onClick={() => onUpdateSettings({ [key]: !val })}
                className="flex items-center justify-between px-3 py-2.5 rounded-2xl border text-xs font-semibold"
                style={{
                  background: val ? 'rgba(var(--am-accent-rgb), 0.14)' : 'var(--am-surface-low)',
                  borderColor: val ? 'var(--am-accent)' : 'var(--am-border)',
                }}
              >
                <span>{label}</span>
                <span className={val ? 'am-accent-text' : ''} style={!val ? { color: 'var(--am-text-muted)' } : undefined}>
                  {val ? 'ON' : 'OFF'}
                </span>
              </button>
            ))}
          </div>

          <div>
            <div className="text-xs font-semibold mb-2" style={{ color: 'var(--am-text-muted)' }}>Accent Presets</div>
            <div className="flex flex-wrap gap-2">
              {ACCENT_PRESETS.map((p) => (
                <button
                  key={p.hex}
                  type="button"
                  onClick={() => onUpdateSettings({ accentHex: p.hex })}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border"
                  style={{
                    borderColor: settings.accentHex.toUpperCase() === p.hex.toUpperCase() ? p.hex : 'var(--am-border)',
                    background: 'var(--am-surface-low)',
                  }}
                >
                  <span className="w-3.5 h-3.5 rounded-full" style={{ background: p.hex }} />
                  {p.name}
                </button>
              ))}
              {settings.savedAccentPresets.map((sp) => (
                <div key={sp.id} className="inline-flex items-center rounded-full border overflow-hidden" style={{ borderColor: 'var(--am-border)', background: 'var(--am-surface-low)' }}>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ accentHex: sp.hex })}
                    className="flex items-center gap-1.5 pl-3 pr-2 py-1.5 text-xs font-semibold"
                  >
                    <span className="w-3 h-3 rounded-full" style={{ background: sp.hex }} />
                    {sp.name}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        savedAccentPresets: settings.savedAccentPresets.filter((x) => x.id !== sp.id),
                      })
                    }
                    className="pr-2.5 pl-0.5 py-1.5 opacity-60 hover:opacity-100"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive HSL Color Studio */}
          <div className="p-3.5 rounded-2xl border flex flex-col gap-2.5" style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" style={{ color: customHex }} /> Custom Color Studio
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs">{customHex}</span>
                <button
                  type="button"
                  onClick={() => {
                    setHue(Math.floor(Math.random() * 360));
                    setSat(60 + Math.floor(Math.random() * 35));
                    setLit(42 + Math.floor(Math.random() * 20));
                  }}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-white/10"
                >
                  Roll
                </button>
              </div>
            </div>
            <label className="text-[11px] flex items-center gap-3">
              <span className="w-16" style={{ color: 'var(--am-text-muted)' }}>Hue {hue}°</span>
              <input
                type="range"
                min={0}
                max={360}
                value={hue}
                onChange={(e) => setHue(Number(e.target.value))}
                className="flex-1 h-2 rounded-full appearance-none cursor-pointer"
                style={{ background: 'linear-gradient(90deg, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)' }}
              />
            </label>
            <label className="text-[11px] flex items-center gap-3">
              <span className="w-16" style={{ color: 'var(--am-text-muted)' }}>Sat {sat}%</span>
              <input type="range" min={15} max={100} value={sat} onChange={(e) => setSat(Number(e.target.value))} className="am-range flex-1" />
            </label>
            <label className="text-[11px] flex items-center gap-3">
              <span className="w-16" style={{ color: 'var(--am-text-muted)' }}>Light {lit}%</span>
              <input type="range" min={25} max={78} value={lit} onChange={(e) => setLit(Number(e.target.value))} className="am-range flex-1" />
            </label>
            <div className="flex gap-2 mt-1">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Preset name (optional)"
                className="flex-1 rounded-xl px-3 py-1.5 text-xs border outline-none"
                style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}
              />
              <button
                type="button"
                onClick={() => {
                  const clean = presetName.trim() || customHex;
                  onUpdateSettings({
                    accentHex: customHex,
                    savedAccentPresets: [
                      ...settings.savedAccentPresets,
                      { id: `acc_${Date.now()}`, name: clean, hex: customHex },
                    ].slice(-8),
                  });
                  setPresetName('');
                  onToast(`Applied accent ${customHex}!`);
                }}
                className="px-4 py-1.5 rounded-xl text-xs font-bold"
                style={{ background: customHex, color: '#080A09' }}
              >
                Apply &amp; Save
              </button>
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold mb-2" style={{ color: 'var(--am-text-muted)' }}>App Font</div>
            <div className="flex flex-wrap gap-2">
              {APP_FONTS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onUpdateSettings({ appFont: f.id })}
                  className="px-3 py-1.5 rounded-full text-xs border"
                  style={{
                    fontFamily: f.css,
                    background: settings.appFont === f.id ? 'var(--am-accent)' : 'var(--am-surface-low)',
                    color: settings.appFont === f.id ? 'var(--am-on-accent)' : 'var(--am-text)',
                    borderColor: settings.appFont === f.id ? 'var(--am-accent)' : 'var(--am-border)',
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Now Playing Customization */}
      {match('now playing background fluid blur monet seekbar wavy waveform design orbit classic mosaic focus gallery rotate vinyl') && (
        <section className="rounded-[24px] p-4 border flex flex-col gap-3.5" style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}>
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Play className="w-4 h-4 am-accent-text" /> Now Playing Studio
          </h2>

          <div>
            <div className="text-xs font-semibold mb-2" style={{ color: 'var(--am-text-muted)' }}>Background Style</div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['fluid', 'Fluid Artwork'],
                  ['static_blur', 'Blurred Art'],
                  ['monet_dynamic', 'Monet Dynamic'],
                  ['solid', 'Solid Surface'],
                  ['monet_colors', 'Monet Colors'],
                ] as [NowPlayingBackgroundStyle, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onUpdateSettings({ nowPlayingBg: id })}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold border"
                  style={
                    settings.nowPlayingBg === id
                      ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)', borderColor: 'var(--am-accent)' }
                      : { background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold mb-2" style={{ color: 'var(--am-text-muted)' }}>Transport Button Design</div>
            <div className="flex flex-wrap gap-2">
              {(['orbit', 'classic', 'mosaic', 'focus', 'gallery'] as NowPlayingDesign[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onUpdateSettings({ nowPlayingDesign: d })}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold border capitalize"
                  style={
                    settings.nowPlayingDesign === d
                      ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)', borderColor: 'var(--am-accent)' }
                      : { background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }
                  }
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm">Seekbar Style</span>
            <div className="flex gap-1.5">
              {(['default', 'wavy', 'waveform'] as SeekbarStyle[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onUpdateSettings({ seekbarStyle: s })}
                  className="px-3 py-1 rounded-full text-xs font-bold capitalize"
                  style={
                    settings.seekbarStyle === s
                      ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' }
                      : { background: 'var(--am-surface-high)', color: 'var(--am-text-muted)' }
                  }
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm">Rotating Vinyl Artwork</span>
            <button
              type="button"
              onClick={() => onUpdateSettings({ rotateArtwork: !settings.rotateArtwork })}
              className="px-3 py-1 rounded-full text-xs font-bold"
              style={
                settings.rotateArtwork
                  ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' }
                  : { background: 'var(--am-surface-high)', color: 'var(--am-text-muted)' }
              }
            >
              {settings.rotateArtwork ? 'ON' : 'OFF'}
            </button>
          </div>
        </section>
      )}

      {/* Lyrics Settings */}
      {match('lyrics sync offset size style karaoke mini') && (
        <section className="rounded-[24px] p-4 border flex flex-col gap-3" style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}>
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Mic2 className="w-4 h-4 am-accent-text" /> Lyrics
          </h2>
          <div className="flex items-center justify-between">
            <span className="text-sm">Show Mini Lyrics in Player Bar</span>
            <button
              type="button"
              onClick={() => onUpdateSettings({ showMiniLyrics: !settings.showMiniLyrics })}
              className="px-3 py-1 rounded-full text-xs font-bold"
              style={
                settings.showMiniLyrics
                  ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' }
                  : { background: 'var(--am-surface-high)', color: 'var(--am-text-muted)' }
              }
            >
              {settings.showMiniLyrics ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Font Size ({settings.lyricsSizePx}px)</span>
            <input
              type="range"
              min={16}
              max={34}
              value={settings.lyricsSizePx}
              onChange={(e) => onUpdateSettings({ lyricsSizePx: Number(e.target.value) })}
              className="am-range w-32"
            />
          </div>
        </section>
      )}

      {/* Home Layout Reorder & Visibility */}
      {match('home layout feed sections reorder hide show') && (
        <section className="rounded-[24px] p-4 border flex flex-col gap-2.5" style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}>
          <h2 className="text-sm font-bold flex items-center gap-2 mb-1">
            <LayoutGrid className="w-4 h-4 am-accent-text" /> Home Layout Sections
          </h2>
          {settings.homeSectionOrder.map((id, idx) => {
            const meta = HOME_SECTION_META[id];
            const hidden = settings.hiddenHomeSections.includes(id);
            return (
              <div
                key={id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl border"
                style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)', opacity: hidden ? 0.55 : 1 }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{meta.title}</div>
                  <div className="text-[10px] truncate" style={{ color: 'var(--am-text-muted)' }}>{meta.subtitle}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" disabled={idx === 0} onClick={() => moveSection(id, -1)} className="p-1.5 rounded-full hover:bg-white/10 disabled:opacity-30">
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" disabled={idx === settings.homeSectionOrder.length - 1} onClick={() => moveSection(id, 1)} className="p-1.5 rounded-full hover:bg-white/10 disabled:opacity-30">
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => toggleSection(id)} className="p-1.5 rounded-full hover:bg-white/10">
                    {hidden ? <EyeOff className="w-3.5 h-3.5 text-red-400" /> : <Eye className="w-3.5 h-3.5 am-accent-text" />}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Data & Backup */}
      {match('data backup export import json history clear excluded') && (
        <section className="rounded-[24px] p-4 border flex flex-col gap-3" style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}>
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Database className="w-4 h-4 am-accent-text" /> Data &amp; Backup
          </h2>
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              f.text().then((txt) => onImportBackup(txt));
              e.target.value = '';
            }}
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => exportFullBackup({ settings, liked: likedTracks, playlists, playLog })}
              className="py-2.5 px-3 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-1.5"
              style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}
            >
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="py-2.5 px-3 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-1.5"
              style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}
            >
              <Upload className="w-3.5 h-3.5" /> Import JSON
            </button>
            <button
              type="button"
              onClick={onClearHistory}
              className="py-2.5 px-3 rounded-2xl border border-red-500/30 text-red-400 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear History
            </button>
          </div>
          {settings.excludedTrackIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onUpdateSettings({ excludedTrackIds: [] });
                onToast('Restored all excluded songs.');
              }}
              className="text-xs text-left hover:underline am-accent-text"
            >
              Restore {settings.excludedTrackIds.length} excluded song(s)
            </button>
          )}
        </section>
      )}

      {/* Install & About */}
      {match('about version install desktop ios safari telegram github ashhar') && (
        <section className="rounded-[24px] p-4 border flex flex-col gap-3" style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}>
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Info className="w-4 h-4 am-accent-text" /> Install &amp; About
          </h2>
          <p className="text-xs" style={{ color: 'var(--am-text-muted)' }}>
            {WEB_BUILD_LABEL} · Developed by Ashhar (India)
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenInstall}
              className="px-4 py-2 rounded-full text-xs font-bold am-accent-bg flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Install on Desktop / iOS Safari
            </button>
            <a
              href={TELEGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-full text-xs font-semibold border flex items-center gap-1.5"
              style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}
            >
              Telegram <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-full text-xs font-semibold border flex items-center gap-1.5"
              style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}
            >
              Android APK Releases <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </section>
      )}
    </div>
  );
}
