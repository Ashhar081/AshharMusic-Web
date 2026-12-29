import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Disc3,
  EyeOff,
  Heart,
  ListPlus,
  MoreVertical,
  Play,
  Plus,
  Share2,
  Shuffle,
  UserRound,
  X,
} from 'lucide-react';
import { DetailTarget, Playlist, Track } from '../types';
import { formatTime, searchFullCatalog } from '../lib/musicApi';

interface DetailOverlayProps {
  target: DetailTarget;
  playlists: Playlist[];
  likedIds: Set<string>;
  currentTrackId?: string;
  qualityPref: '320kbps' | '160kbps' | '96kbps';
  onClose: () => void;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onToggleLike: (track: Track) => void;
  onOpenMenu: (track: Track) => void;
  onRemoveFromPlaylist: (playlistId: string, trackId: string) => void;
}

export function DetailOverlay({
  target,
  playlists,
  likedIds,
  currentTrackId,
  qualityPref,
  onClose,
  onPlayTrack,
  onToggleLike,
  onOpenMenu,
  onRemoveFromPlaylist,
}: DetailOverlayProps) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);

  const playlist = target?.type === 'playlist' ? playlists.find((p) => p.id === target.id) : undefined;

  useEffect(() => {
    if (!target) return;
    if (target.type === 'playlist') {
      setTracks(playlist?.tracks || []);
      return;
    }
    let active = true;
    setLoading(true);
    const q = target.type === 'artist' ? target.name : `${target.title} ${target.artist}`;
    searchFullCatalog(q, 24, qualityPref).then((res) => {
      if (active) {
        setTracks(res);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [target, qualityPref, playlist?.tracks]);

  if (!target) return null;

  const title =
    target.type === 'artist'
      ? target.name
      : target.type === 'album'
        ? target.title
        : playlist?.name || 'Playlist';
  const subtitle =
    target.type === 'artist'
      ? 'Artist · Top Full Tracks'
      : target.type === 'album'
        ? target.artist || 'Album'
        : `${tracks.length} songs`;
  const cover = tracks.find((t) => t.artworkUrl)?.artworkUrl || '';

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto pb-36 md:pb-24" style={{ background: 'var(--am-bg)' }}>
      <div className="max-w-4xl mx-auto px-4 md:px-8 py-5">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-full text-xs font-semibold mb-4 border"
          style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>

        <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5 p-6 rounded-[28px] border mb-6" style={{ background: 'linear-gradient(135deg, rgba(var(--am-accent-rgb), 0.18), var(--am-surface))', borderColor: 'var(--am-border)' }}>
          <div className={`w-36 h-36 ${target.type === 'artist' ? 'rounded-full' : 'rounded-2xl'} overflow-hidden shrink-0 am-surface-high flex items-center justify-center shadow-2xl`}>
            {cover ? (
              <img src={cover} alt={title} className="w-full h-full object-cover" />
            ) : target.type === 'artist' ? (
              <UserRound className="w-12 h-12 am-accent-text" />
            ) : (
              <Disc3 className="w-12 h-12 am-accent-text" />
            )}
          </div>
          <div className="flex-1 min-w-0 text-center sm:text-left">
            <span className="text-[11px] uppercase tracking-widest font-bold am-accent-text">{target.type}</span>
            <h1 className="text-2xl md:text-3xl font-extrabold truncate mt-1">{title}</h1>
            <p className="text-sm mt-1" style={{ color: 'var(--am-text-muted)' }}>
              {subtitle}
            </p>
            <div className="flex items-center justify-center sm:justify-start gap-2.5 mt-4">
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => tracks[0] && onPlayTrack(tracks[0], tracks)}
                className="px-5 py-2.5 rounded-full text-sm font-bold flex items-center gap-2 am-accent-bg disabled:opacity-40"
              >
                <Play className="w-4 h-4 fill-current" /> Play All
              </button>
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => {
                  const shuf = [...tracks].sort(() => Math.random() - 0.5);
                  if (shuf[0]) onPlayTrack(shuf[0], shuf);
                }}
                className="px-4 py-2.5 rounded-full text-sm font-semibold flex items-center gap-2 border disabled:opacity-40"
                style={{ background: 'var(--am-surface-high)', borderColor: 'var(--am-border)' }}
              >
                <Shuffle className="w-4 h-4" /> Shuffle
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm" style={{ color: 'var(--am-text-muted)' }}>
            Loading tracks…
          </div>
        ) : tracks.length === 0 ? (
          <div className="py-12 text-center text-sm rounded-2xl border" style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)', color: 'var(--am-text-muted)' }}>
            No songs here yet.
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {tracks.map((t, idx) => {
              const active = t.id === currentTrackId;
              const liked = likedIds.has(t.id);
              return (
                <div
                  key={`${t.id}-${idx}`}
                  onClick={() => onPlayTrack(t, tracks)}
                  className="flex items-center gap-3 p-2.5 rounded-2xl border cursor-pointer transition-colors hover:opacity-95"
                  style={{
                    background: active ? 'rgba(var(--am-accent-rgb), 0.12)' : 'var(--am-surface-low)',
                    borderColor: active ? 'rgba(var(--am-accent-rgb), 0.35)' : 'var(--am-border)',
                  }}
                >
                  <span className="w-6 text-center text-xs tabular-nums" style={{ color: active ? 'var(--am-accent)' : 'var(--am-text-muted)' }}>
                    {idx + 1}
                  </span>
                  <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0 am-surface-high">
                    {t.artworkUrl ? <img src={t.artworkUrl} alt={t.title} className="w-full h-full object-cover" /> : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm font-semibold truncate ${active ? 'am-accent-text' : ''}`}>{t.title}</div>
                    <div className="text-xs truncate" style={{ color: 'var(--am-text-muted)' }}>
                      {t.artist}
                    </div>
                  </div>
                  <span className="hidden sm:inline text-xs tabular-nums" style={{ color: 'var(--am-text-muted)' }}>
                    {formatTime(t.durationSec)}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleLike(t);
                    }}
                    className="p-2 rounded-full"
                    aria-label="Like"
                  >
                    <Heart className="w-4 h-4" style={{ color: liked ? 'var(--am-accent)' : 'var(--am-text-muted)', fill: liked ? 'var(--am-accent)' : 'none' }} />
                  </button>
                  {target.type === 'playlist' && playlist && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveFromPlaylist(playlist.id, t.id);
                      }}
                      className="p-2 rounded-full text-red-400 hover:bg-red-500/10"
                      title="Remove from playlist"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenMenu(t);
                    }}
                    className="p-2 rounded-full"
                    aria-label="More options"
                  >
                    <MoreVertical className="w-4 h-4" style={{ color: 'var(--am-text-muted)' }} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

interface TrackMenuProps {
  track: Track | null;
  liked: boolean;
  playlists: Playlist[];
  onClose: () => void;
  onPlayNow: (t: Track) => void;
  onPlayNext: (t: Track) => void;
  onAddToQueue: (t: Track) => void;
  onToggleLike: (t: Track) => void;
  onAddToPlaylist: (playlistId: string, t: Track) => void;
  onCreatePlaylistWithTrack: (name: string, t: Track) => void;
  onShare: (t: Track) => void;
  onOpenArtist: (name: string) => void;
  onOpenAlbum: (title: string, artist: string) => void;
  onExclude: (t: Track) => void;
}

export function TrackContextMenu({
  track,
  liked,
  playlists,
  onClose,
  onPlayNow,
  onPlayNext,
  onAddToQueue,
  onToggleLike,
  onAddToPlaylist,
  onCreatePlaylistWithTrack,
  onShare,
  onOpenArtist,
  onOpenAlbum,
  onExclude,
}: TrackMenuProps) {
  const [showPlPicker, setShowPlPicker] = useState(false);
  const [newPlName, setNewPlName] = useState('');

  if (!track) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm p-0 md:p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-[28px] md:rounded-[28px] border overflow-hidden shadow-2xl"
        style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border-strong)' }}
      >
        <div className="flex items-center gap-3 p-4 border-b" style={{ borderColor: 'var(--am-border)' }}>
          <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 am-surface-high">
            {track.artworkUrl ? <img src={track.artworkUrl} alt={track.title} className="w-full h-full object-cover" /> : null}
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-bold text-sm truncate">{track.title}</div>
            <div className="text-xs truncate" style={{ color: 'var(--am-text-muted)' }}>
              {track.artist} · {track.quality || 'HD'}
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        {showPlPicker ? (
          <div className="p-4 flex flex-col gap-2.5 max-h-72 overflow-y-auto">
            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--am-text-muted)' }}>
              Add to Playlist
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newPlName}
                onChange={(e) => setNewPlName(e.target.value)}
                placeholder="New playlist name…"
                className="flex-1 rounded-xl px-3 py-2 text-xs border outline-none"
                style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}
              />
              <button
                type="button"
                onClick={() => {
                  if (!newPlName.trim()) return;
                  onCreatePlaylistWithTrack(newPlName.trim(), track);
                  setNewPlName('');
                  setShowPlPicker(false);
                  onClose();
                }}
                className="px-3 py-2 rounded-xl text-xs font-bold am-accent-bg flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Create
              </button>
            </div>
            {playlists.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onAddToPlaylist(p.id, track);
                  setShowPlPicker(false);
                  onClose();
                }}
                className="text-left px-3.5 py-2.5 rounded-xl border text-sm font-medium hover:opacity-90"
                style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}
              >
                {p.name}
              </button>
            ))}
          </div>
        ) : (
          <div className="p-2 flex flex-col">
            {[
              { icon: Play, label: 'Play Now', fn: () => onPlayNow(track) },
              { icon: ListPlus, label: 'Play Next', fn: () => onPlayNext(track) },
              { icon: Plus, label: 'Add to Queue', fn: () => onAddToQueue(track) },
              { icon: Heart, label: liked ? 'Remove from Liked Songs' : 'Add to Liked Songs', fn: () => onToggleLike(track) },
              { icon: ListPlus, label: 'Add to Playlist…', fn: () => setShowPlPicker(true), keepOpen: true },
              { icon: Share2, label: 'Share Card (Song / Lyrics PNG)', fn: () => onShare(track) },
              { icon: UserRound, label: 'Go to Artist', fn: () => onOpenArtist(track.artist.split(',')[0].trim()) },
              { icon: Disc3, label: 'Go to Album', fn: () => onOpenAlbum(track.album, track.artist.split(',')[0].trim()) },
              { icon: EyeOff, label: 'Exclude / Hide Song', fn: () => onExclude(track), danger: true },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  item.fn();
                  if (!item.keepOpen) onClose();
                }}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-left hover:bg-white/5 ${
                  item.danger ? 'text-red-400' : ''
                }`}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
