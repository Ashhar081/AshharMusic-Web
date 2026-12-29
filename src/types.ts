export type TrackSource = 'catalog' | 'audius' | 'local';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string;
  streamUrl: string;
  durationSec: number;
  source: TrackSource;
  quality?: string;
}

export interface LyricLine {
  timeSec: number;
  text: string;
}

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
  tracks?: Track[];
  pinned?: boolean;
  source?: 'user' | 'liked' | 'local' | 'imported';
  createdAt: number;
}

export interface PlayLogEntry {
  track: Track;
  playedAt: number;
  durationListenedSec: number;
}

export interface SavedAccentPreset {
  id: string;
  name: string;
  hex: string;
}

export interface UserEqPreset {
  name: string;
  gainsDb: number[];
}

export type ThemeMode = 'system' | 'dark' | 'light';
export type NowPlayingBackgroundStyle = 'fluid' | 'static_blur' | 'monet_dynamic' | 'solid' | 'monet_colors';
export type NowPlayingDesign = 'orbit' | 'classic' | 'mosaic' | 'focus' | 'gallery';
export type SeekbarStyle = 'default' | 'wavy' | 'waveform';
export type LyricsStyle = 'karaoke' | 'center' | 'editorial';
export type RepeatMode = 'off' | 'all' | 'one';
export type AppFontId = 'poppins' | 'inter' | 'space_grotesk' | 'sora' | 'outfit' | 'jetbrains_mono' | 'system';

export type HomeSectionId =
  | 'quick_picks'
  | 'heavy_rotation'
  | 'recently_played'
  | 'hindi_trending'
  | 'punjabi_hits'
  | 'lofi_night'
  | 'indie_fresh'
  | 'top_artists'
  | 'albums_rotation';

export interface AppSettings {
  themeMode: ThemeMode;
  amoledBlack: boolean;
  liquidGlass: boolean;
  accentHex: string;
  savedAccentPresets: SavedAccentPreset[];
  appFont: AppFontId;
  boldFont: boolean;
  nowPlayingBg: NowPlayingBackgroundStyle;
  nowPlayingDesign: NowPlayingDesign;
  seekbarStyle: SeekbarStyle;
  rotateArtwork: boolean;
  streamingQualityPref: '320kbps' | '160kbps' | '96kbps';
  eqEnabled: boolean;
  eqPresetName: string;
  eqGainsDb: number[];
  userEqPresets: UserEqPreset[];
  crossfadeSec: number;
  loudnessNormalization: boolean;
  playbackSpeed: number;
  persistentShuffle: boolean;
  lyricsSizePx: number;
  lyricsOffsetSec: number;
  lyricsStyle: LyricsStyle;
  showMiniLyrics: boolean;
  homeSectionOrder: HomeSectionId[];
  hiddenHomeSections: HomeSectionId[];
  excludedTrackIds: string[];
  jamUsername: string;
  jamDisplayName: string;
  jamAvatarUrl: string;
  jamServerWs: string;
}

export type ViewId = 'feed' | 'search' | 'library' | 'stats' | 'settings';

export type DetailTarget =
  | { type: 'artist'; name: string }
  | { type: 'album'; title: string; artist: string }
  | { type: 'playlist'; id: string }
  | null;

/* ==================== JAM / SOCIAL TYPES ==================== */
export interface SocialUser {
  username: string;
  display_name: string;
  avatar_url?: string;
  last_seen_at?: number;
  online?: boolean;
}

export interface FriendRequestRecord {
  from: string;
  to: string;
  display_name?: string;
  avatar_url?: string;
  created_at?: number;
}

export interface JamInviteState {
  status: 'none' | 'pending_sent' | 'pending_received' | 'accepted' | string;
  room_code?: string;
  initiator?: string;
  host_pass_expires_at?: number;
  updated_at?: number;
  active?: boolean;
}

export interface FriendSummary {
  username: string;
  display_name: string;
  avatar_url?: string;
  online?: boolean;
  last_seen_at?: number;
  last_message?: string;
  last_kind?: string;
  last_message_at?: number;
  last_from?: string;
  unread_count?: number;
  jam_invite?: JamInviteState;
}

export interface JamTrackPayload {
  id: string;
  title: string;
  artist: string;
  album?: string;
  artwork_url?: string;
  duration_ms?: number;
  source?: string;
  suggested_by?: string;
}

export interface DMMessage {
  id: string;
  from: string;
  to: string;
  user_name?: string;
  avatar_url?: string;
  kind: 'text' | 'image' | 'video' | 'audio' | 'track' | string;
  text: string;
  timestamp: number;
  media_url?: string;
  media_mime?: string;
  duration_ms?: number;
  file_name?: string;
  track?: JamTrackPayload;
  deleted?: boolean;
}

export interface RoomParticipant {
  id: string;
  name: string;
  username?: string;
  avatar_url?: string;
  is_host?: boolean;
  is_cohost?: boolean;
}

export interface RoomChatPoll {
  question: string;
  options: string[];
  votes?: string[][];
}

export interface RoomChatMessage {
  id: string;
  user_id: string;
  user_name: string;
  username?: string;
  avatar_url?: string;
  is_host?: boolean;
  kind?: string;
  text: string;
  timestamp: number;
  media_url?: string;
  media_mime?: string;
  duration_ms?: number;
  file_name?: string;
  track?: JamTrackPayload;
  poll?: RoomChatPoll;
  reactions?: Record<string, string[]>;
  deleted?: boolean;
}

/* ==================== ACCOUNT & SUBSCRIPTION ==================== */
export interface AccountState {
  signedIn: boolean;
  customerId: string;
  name: string;
  email: string;
  mobileNumber: string;
  sessionToken: string;
}

export interface SubscriptionState {
  subscriberId: string;
  subscriptionId?: string;
  orderId?: string;
  activePlanId: 'ashharmusic_pro_monthly' | 'ashharmusic_jam_3h';
  status: string;
  active: boolean;
  jamPassActive: boolean;
  jamPassStatus: string;
  jamPassExpiresAt?: string;
  jamPassSecondsRemaining: number;
  jamPassToken?: string;
  ownerMasterActive: boolean;
  ownerMasterExpiresAt?: string;
  ownerMasterToken?: string;
  amountRupees: string;
  payeeVpa?: string;
  upiUri?: string;
  qrSvg?: string;
  expiresAt?: string;
  daysRemaining: number;
  autoVerificationReady: boolean;
  onlineObserversCount: number;
  billingNotice?: string;
}
