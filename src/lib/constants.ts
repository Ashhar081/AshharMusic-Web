import { AppFontId, AppSettings, HomeSectionId } from '../types';

export const APP_VERSION = '2.1';
export const WEB_BUILD_LABEL = 'AshharMusic v2.1 · Web & Desktop';
export const TELEGRAM_URL = 'https://t.me/Ashharmusic';
export const RELEASES_URL = 'https://github.com/Ashhar081/AshharMusic-Releases/releases';

export const JAM_DEFAULT_WS = 'wss://ashharmusic-jam.onrender.com/ws';
export const JAM_DEFAULT_HTTP = 'https://ashharmusic-jam.onrender.com';
export const PAY_BASE_URL = 'https://ashharmusic-pay.onrender.com';

export const PLAN_PRO_MONTHLY = 'ashharmusic_pro_monthly' as const;
export const PLAN_JAM_3H = 'ashharmusic_jam_3h' as const;

export const EQ_BAND_FREQS_HZ = [
  25, 40, 63, 100, 160, 250, 400, 630, 1000, 1600, 2500, 4000, 6300, 10000, 16000,
];

export const EQ_MAX_GAIN_DB = 12;

export function eqBandLabel(hz: number): string {
  if (hz < 1000) return String(hz);
  if (hz % 1000 === 0) return `${hz / 1000}K`;
  return `${(hz / 1000).toFixed(1)}K`;
}

export function eqBandCategory(hz: number): string {
  if (hz <= 40) return 'SUB';
  if (hz <= 100) return 'BASS';
  if (hz <= 250) return 'LOW-MID';
  if (hz <= 1000) return 'MID';
  if (hz <= 2500) return 'HIGH-MID';
  if (hz <= 6300) return 'PRES';
  return 'AIR';
}

const REF_FREQS = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
function sampleCurve(gains10: number[]): number[] {
  return EQ_BAND_FREQS_HZ.map((hz) => {
    if (hz <= REF_FREQS[0]) return gains10[0];
    if (hz >= REF_FREQS[REF_FREQS.length - 1]) return gains10[gains10.length - 1];
    const upper = REF_FREQS.findIndex((f) => f >= hz);
    const lower = upper - 1;
    const t = Math.log(hz / REF_FREQS[lower]) / Math.log(REF_FREQS[upper] / REF_FREQS[lower]);
    return Number((gains10[lower] + (gains10[upper] - gains10[lower]) * t).toFixed(1));
  });
}

export interface EqPresetDef {
  name: string;
  gainsDb: number[];
}

export const EQ_PRESETS: EqPresetDef[] = [
  { name: 'Default', gainsDb: EQ_BAND_FREQS_HZ.map(() => 0) },
  {
    name: 'Studio Master',
    gainsDb: [2.6, 2.8, 2.2, 0.6, -1.8, -2.6, -1.2, 0.0, 1.2, 2.4, 3.6, 4.0, 4.2, 4.5, 4.8],
  },
  { name: 'Sub Bass', gainsDb: sampleCurve([9.4, 8.5, 4.5, 1.5, 0, 0, 0, 0, 0, 0]) },
  { name: 'Bass Heavy', gainsDb: sampleCurve([7, 6, 5, 3, 1, 0, -1, -1, 0, 0]) },
  { name: 'Hardstyle', gainsDb: sampleCurve([6.6, 12, 0.6, -12, 0.3, 6.5, -1.1, -4.5, -7.7, -10]) },
  {
    name: 'Acoustic',
    gainsDb: [3.0, 2.5, 2.0, 1.5, 0.5, 1.0, 1.5, 2.0, 2.0, 1.5, 1.0, 1.0, 1.0, 1.5, 1.5],
  },
  {
    name: 'Vocal Clarity',
    gainsDb: [-1.5, -1.0, -0.5, 0, 0.5, 1.0, 2.0, 3.0, 3.5, 3.0, 2.5, 2.0, 1.5, 1.5, 1.0],
  },
  {
    name: 'Classical',
    gainsDb: [3.0, 2.5, 2.0, 1.5, 0.5, 0, 0, 0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.0],
  },
  {
    name: 'Jazz',
    gainsDb: [2.5, 2.0, 1.5, 1.0, 0, -0.5, 0, 0.5, 1.0, 1.5, 2.0, 2.0, 2.5, 2.5, 2.5],
  },
  {
    name: 'Rock',
    gainsDb: [4.0, 3.5, 3.0, 1.5, 0, -1.0, -1.0, -0.5, 0.5, 1.5, 2.5, 3.0, 3.5, 4.0, 4.0],
  },
  {
    name: 'Pop',
    gainsDb: [-1.0, -0.5, 0.0, 1.0, 1.5, 2.0, 2.0, 1.5, 1.0, 0.5, 0.5, 1.0, 1.5, 2.0, 2.5],
  },
  {
    name: 'Treble Air',
    gainsDb: [0, 0, 0, -0.5, -0.5, -0.5, 0, 0.5, 1.0, 1.5, 2.0, 3.0, 3.5, 4.5, 5.0],
  },
  {
    name: 'Deep Bass Clean',
    gainsDb: [5.0, 4.5, 3.5, 2.5, 1.0, 0, -0.5, -0.5, 0, 0, 0, 0, 0.5, 0.5, 0.5],
  },
  {
    name: 'Electronic',
    gainsDb: [4.5, 4.0, 3.0, 2.0, 0.5, -0.5, 0, 1.0, 2.0, 2.5, 2.5, 2.5, 3.0, 3.5, 4.0],
  },
  {
    name: 'R&B',
    gainsDb: [5.0, 4.5, 3.5, 2.0, 1.0, -0.5, -1.0, -0.5, 0.5, 1.5, 2.0, 2.5, 3.0, 3.0, 3.0],
  },
];

export const ACCENT_PRESETS = [
  { name: 'AM Emerald', hex: '#1ED760' },
  { name: 'Cyan Pulse', hex: '#06B6D4' },
  { name: 'Electric Violet', hex: '#A855F7' },
  { name: 'Sunset Amber', hex: '#F59E0B' },
  { name: 'Crimson Beat', hex: '#EF4444' },
  { name: 'Rose Velvet', hex: '#EC4899' },
  { name: 'Royal Blue', hex: '#3B82F6' },
  { name: 'Monochrome', hex: '#E4E4E7' },
];

export const APP_FONTS: { id: AppFontId; label: string; css: string }[] = [
  { id: 'poppins', label: 'Poppins (Signature)', css: "'Poppins', sans-serif" },
  { id: 'inter', label: 'Inter', css: "'Inter', sans-serif" },
  { id: 'space_grotesk', label: 'Space Grotesk', css: "'Space Grotesk', sans-serif" },
  { id: 'sora', label: 'Sora', css: "'Sora', sans-serif" },
  { id: 'outfit', label: 'Outfit', css: "'Outfit', sans-serif" },
  { id: 'jetbrains_mono', label: 'JetBrains Mono', css: "'JetBrains Mono', monospace" },
  { id: 'system', label: 'System Default', css: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
];

export const HOME_SECTION_META: Record<HomeSectionId, { title: string; subtitle: string }> = {
  quick_picks: { title: 'Quick Picks', subtitle: 'Compact 2-column instant play tiles' },
  heavy_rotation: { title: 'Heavy Rotation', subtitle: 'Your most replayed songs' },
  recently_played: { title: 'Jump Back In', subtitle: 'Recently listened tracks' },
  hindi_trending: { title: 'Trending Bollywood', subtitle: 'Full-length 320kbps Hindi hits' },
  punjabi_hits: { title: 'Punjabi Beats', subtitle: 'Diljit, Karan Aujla & Punjabi anthems' },
  lofi_night: { title: 'Late Night Lofi', subtitle: 'Chill romantic mixes for midnight' },
  indie_fresh: { title: 'Fresh Indie Finds', subtitle: 'Full-length independent streams' },
  top_artists: { title: 'Top Artists', subtitle: 'Artists dominating your rotation' },
  albums_rotation: { title: 'Albums in Rotation', subtitle: 'Full albums & singles to explore' },
};

export const DEFAULT_HOME_SECTION_ORDER: HomeSectionId[] = [
  'quick_picks',
  'recently_played',
  'hindi_trending',
  'punjabi_hits',
  'lofi_night',
  'top_artists',
  'heavy_rotation',
  'albums_rotation',
  'indie_fresh',
];

export const MOOD_CHIPS = [
  { id: 'all', label: 'All', query: '' },
  { id: 'hindi', label: 'Hindi Hits', query: 'Arijit Singh Pritam hits' },
  { id: 'punjabi', label: 'Punjabi', query: 'Karan Aujla Diljit Dosanjh' },
  { id: 'lofi', label: 'Lofi', query: 'Hindi lofi chill slow reverb' },
  { id: 'romantic', label: 'Romantic', query: 'Bollywood romantic love songs' },
  { id: 'party', label: 'Party', query: 'Bollywood party dance hits' },
  { id: 'workout', label: 'Workout', query: 'Gym workout hype music' },
  { id: 'south', label: 'South Hits', query: 'Anirudh Tamil Telugu hits' },
  { id: 'global', label: 'Global', query: 'Top English pop hits' },
  { id: 'retro', label: '90s Classic', query: '90s Bollywood evergreen hits' },
];

export const GENRE_CARDS = [
  { id: 'bollywood', label: 'Bollywood', query: 'Bollywood top songs', from: '#1DB954', to: '#0B3B21' },
  { id: 'punjabi', label: 'Punjabi', query: 'Punjabi trending songs', from: '#F59E0B', to: '#78350F' },
  { id: 'lofi', label: 'Lofi Chill', query: 'Hindi lofi chill', from: '#8B5CF6', to: '#2E1065' },
  { id: 'romantic', label: 'Romance', query: 'Romantic Hindi songs', from: '#EC4899', to: '#701A75' },
  { id: 'hiphop', label: 'Desi Hip-Hop', query: 'Desi hip hop Seedhe Maut Kr$na Divine', from: '#EF4444', to: '#7F1D1D' },
  { id: 'sufi', label: 'Sufi & Qawwali', query: 'Nusrat Fateh Ali Khan Rahat Sufi', from: '#0EA5E9', to: '#0C4A6E' },
  { id: 'tamil', label: 'Tamil & Telugu', query: 'Anirudh Ravichander hits', from: '#14B8A6', to: '#134E4A' },
  { id: 'edm', label: 'Electronic', query: 'Electronic festival dance', from: '#6366F1', to: '#312E81' },
  { id: 'retro', label: '90s Evergreen', query: '90s Kumar Sanu Udit Narayan hits', from: '#D97706', to: '#451A03' },
  { id: 'english', label: 'Global Pop', query: 'English pop hits 2025', from: '#3B82F6', to: '#1E3A8A' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  themeMode: 'dark',
  amoledBlack: false,
  liquidGlass: true,
  accentHex: '#1ED760',
  savedAccentPresets: [],
  appFont: 'poppins',
  boldFont: false,
  nowPlayingBg: 'fluid',
  nowPlayingDesign: 'orbit',
  seekbarStyle: 'wavy',
  rotateArtwork: false,
  streamingQualityPref: '320kbps',
  eqEnabled: false,
  eqPresetName: 'Default',
  eqGainsDb: EQ_BAND_FREQS_HZ.map(() => 0),
  userEqPresets: [],
  crossfadeSec: 0,
  loudnessNormalization: false,
  playbackSpeed: 1,
  persistentShuffle: true,
  lyricsSizePx: 22,
  lyricsOffsetSec: 0,
  lyricsStyle: 'karaoke',
  showMiniLyrics: true,
  homeSectionOrder: [...DEFAULT_HOME_SECTION_ORDER],
  hiddenHomeSections: [],
  excludedTrackIds: [],
  jamUsername: '',
  jamDisplayName: 'Listener',
  jamAvatarUrl: '',
  jamServerWs: JAM_DEFAULT_WS,
};
