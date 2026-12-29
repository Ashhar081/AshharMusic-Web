import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Image as ImageIcon,
  LogOut,
  Mic,
  Music2,
  Pause,
  Play,
  Radio,
  Search,
  Send,
  SkipBack,
  SkipForward,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  DMMessage,
  FriendRequestRecord,
  FriendSummary,
  JamTrackPayload,
  RoomChatMessage,
  RoomParticipant,
  SocialUser,
  SubscriptionState,
  Track,
} from '../types';
import {
  JamApiError,
  fetchChatHistory,
  fetchRoomCounts,
  fetchSocialSnapshot,
  markChatRead,
  normalizeUsername,
  registerSocialProfile,
  respondFriendRequest,
  respondJamInvite,
  searchSocialUsers,
  sendDMMessage,
  sendFriendRequest,
  sendJamInvite,
  uploadJamMedia,
} from '../lib/jamApi';
import { safeMediaUrl } from '../lib/musicApi';

interface JamModalProps {
  open: boolean;
  myUsername: string;
  myDisplayName: string;
  serverWsUrl: string;
  subscription: SubscriptionState;
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTimeSec: number;
  onClose: () => void;
  onSaveProfile: (username: string, displayName: string) => void;
  onOpenJamPass: () => void;
  onPlaybackToggle: () => void;
  onPlaybackPrev: () => void;
  onPlaybackNext: () => void;
  onRemoteTrackSync: (track: JamTrackPayload, play: boolean, positionMs: number) => void;
  onToast: (msg: string) => void;
  onConnectionChange: (connected: boolean, unread: number) => void;
}

function fmtTime(ms: number | undefined): string {
  if (!ms || ms <= 0) return '';
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function genRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function JamModal({
  open,
  myUsername,
  myDisplayName,
  serverWsUrl,
  subscription,
  currentTrack,
  isPlaying,
  currentTimeSec,
  onClose,
  onSaveProfile,
  onOpenJamPass,
  onPlaybackToggle,
  onPlaybackPrev,
  onPlaybackNext,
  onRemoteTrackSync,
  onToast,
  onConnectionChange,
}: JamModalProps) {
  const [tab, setTab] = useState<'chats' | 'rooms'>('chats');
  const [roomSubTab, setRoomSubTab] = useState<'join' | 'create'>('join');

  // Profile setup
  const [draftUser, setDraftUser] = useState(myUsername);
  const [draftName, setDraftName] = useState(myDisplayName || 'Listener');
  const [editingProfile, setEditingProfile] = useState(!myUsername || myUsername.length < 3);

  // Social state
  const [friends, setFriends] = useState<FriendSummary[]>([]);
  const [incomingReqs, setIncomingReqs] = useState<FriendRequestRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SocialUser[]>([]);
  const [activeFriend, setActiveFriend] = useState<FriendSummary | null>(null);
  const [dmMessages, setDmMessages] = useState<DMMessage[]>([]);
  const [dmInput, setDmInput] = useState('');
  const [sending, setSending] = useState(false);

  // Voice recording
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const holdDelayRef = useRef<number | null>(null);
  const didLongPressRef = useRef<boolean>(false);
  const holdStartRef = useRef<number>(0);

  // Room WebSocket state
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [roomMode, setRoomMode] = useState<'collaborative' | 'host_only'>('collaborative');
  const [generatedCode, setGeneratedCode] = useState('');
  const [activeRoomCode, setActiveRoomCode] = useState('');
  const [roomConnected, setRoomConnected] = useState(false);
  const [isRoomHost, setIsRoomHost] = useState(false);
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [roomChat, setRoomChat] = useState<RoomChatMessage[]>([]);
  const [roomChatInput, setRoomChatInput] = useState('');
  const [activeRoomCount, setActiveRoomCount] = useState(0);
  const [syncError, setSyncError] = useState('');

  const roomWsRef = useRef<WebSocket | null>(null);
  const inboxWsRef = useRef<WebSocket | null>(null);
  const dmEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hasJamPass = Boolean(subscription.jamPassActive || subscription.ownerMasterActive);
  const jamToken = subscription.ownerMasterToken || subscription.jamPassToken || '';

  const unreadTotal = friends.reduce((acc, f) => acc + (f.unread_count || 0), 0);

  useEffect(() => {
    onConnectionChange(roomConnected, unreadTotal);
  }, [roomConnected, unreadTotal, onConnectionChange]);

  const refreshSocial = async () => {
    const clean = normalizeUsername(myUsername);
    if (clean.length < 3) return;
    try {
      await registerSocialProfile(serverWsUrl, clean, myDisplayName);
      const snap = await fetchSocialSnapshot(serverWsUrl, clean);
      setFriends(snap.friends);
      setIncomingReqs(snap.incoming_requests);
      if (activeFriend) {
        const updated = snap.friends.find((f) => f.username === activeFriend.username);
        if (updated) setActiveFriend(updated);
      }
      setSyncError('');
    } catch {
      setSyncError('Connecting to Jam server… (Render free tier can take ~30s to wake)');
    }
  };

  useEffect(() => {
    if (!open) return;
    fetchRoomCounts(serverWsUrl).then(setActiveRoomCount);
    if (normalizeUsername(myUsername).length >= 3) {
      refreshSocial();
    }
  }, [open, myUsername, serverWsUrl]);

  // Connect Inbox WebSocket with automatic exponential backoff + jitter reconnect
  useEffect(() => {
    const clean = normalizeUsername(myUsername);
    if (clean.length < 3) return;
    let disposed = false;
    let retryCount = 0;
    let reconnectTimer: number | null = null;
    const baseWs = serverWsUrl.replace(/\/ws.*$/, '');

    const connectInbox = () => {
      if (disposed) return;
      const ws = new WebSocket(`${baseWs}/ws/social?username=${encodeURIComponent(clean)}`);
      inboxWsRef.current = ws;
      ws.onopen = () => {
        retryCount = 0;
      };
      ws.onmessage = () => {
        refreshSocial();
        if (activeFriend) {
          fetchChatHistory(serverWsUrl, clean, activeFriend.username)
            .then((res) => setDmMessages(res.messages))
            .catch(() => {});
        }
      };
      ws.onclose = () => {
        inboxWsRef.current = null;
        if (disposed) return;
        const delayMs = Math.min(15_000, 1000 * Math.pow(2, retryCount)) + Math.floor(Math.random() * 450);
        retryCount = Math.min(retryCount + 1, 5);
        reconnectTimer = window.setTimeout(connectInbox, delayMs);
      };
    };

    connectInbox();
    return () => {
      disposed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      inboxWsRef.current?.close();
      inboxWsRef.current = null;
    };
  }, [myUsername, serverWsUrl, activeFriend?.username]);

  // Scroll DM list
  useEffect(() => {
    dmEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [dmMessages.length, activeFriend?.username]);

  const openFriendChat = async (friend: FriendSummary) => {
    setActiveFriend(friend);
    const clean = normalizeUsername(myUsername);
    try {
      const res = await fetchChatHistory(serverWsUrl, clean, friend.username);
      setDmMessages(res.messages);
      await markChatRead(serverWsUrl, clean, friend.username);
      setFriends((prev) => prev.map((f) => (f.username === friend.username ? { ...f, unread_count: 0 } : f)));
    } catch {
      onToast('Could not load chat history.');
    }
  };

  const handleSaveProfile = async () => {
    const clean = normalizeUsername(draftUser);
    if (clean.length < 3) {
      onToast('Username must be 3–24 characters (a-z, 0-9, _, .)');
      return;
    }
    try {
      await registerSocialProfile(serverWsUrl, clean, draftName);
      onSaveProfile(clean, draftName.trim() || 'Listener');
      setEditingProfile(false);
      onToast(`Saved @${clean}!`);
      refreshSocial();
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Could not save profile.');
    }
  };

  const handleSearchUsers = async () => {
    if (!searchQuery.trim()) return;
    try {
      const users = await searchSocialUsers(serverWsUrl, searchQuery, myUsername);
      setSearchResults(users);
    } catch {
      onToast('User search failed.');
    }
  };

  const handleSendFriendReq = async (to: string) => {
    try {
      const res = await sendFriendRequest(serverWsUrl, myUsername, to);
      onToast(res.auto_accepted ? `You and @${to} are now friends!` : `Friend request sent to @${to}!`);
      refreshSocial();
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Could not send request.');
    }
  };

  const handleSendInvite = async (friend: FriendSummary) => {
    const code = activeRoomCode || generatedCode || genRoomCode();
    try {
      await sendJamInvite(serverWsUrl, myUsername, friend.username, jamToken, code);
      setGeneratedCode(code);
      connectRoom(code, 'create', roomMode);
      onToast(`Jam invite sent to @${friend.username}!`);
      refreshSocial();
    } catch (e) {
      if (e instanceof JamApiError && e.status === 402) {
        onToast('Jam Pass (₹11 / 3h) required to start & invite!');
        onOpenJamPass();
        return;
      }
      onToast(e instanceof Error ? e.message : 'Could not send invite.');
    }
  };

  const handleRespondInvite = async (friend: FriendSummary, accept: boolean) => {
    try {
      const inv = await respondJamInvite(serverWsUrl, myUsername, friend.username, accept);
      refreshSocial();
      if (accept && inv.room_code) {
        connectRoom(inv.room_code, 'join');
        await openFriendChat({ ...friend, jam_invite: inv });
        onToast(`Joined Jam with @${friend.username}!`);
      }
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Could not respond to invite.');
    }
  };

  const handleSendDM = async (kind: 'text' | 'track' | 'image' | 'video' | 'audio' = 'text', extra?: Record<string, unknown>) => {
    if (!activeFriend) return;
    if (kind === 'text' && !dmInput.trim()) return;
    setSending(true);
    try {
      const msg = await sendDMMessage(serverWsUrl, {
        from: myUsername,
        to: activeFriend.username,
        kind,
        text: kind === 'text' ? dmInput.trim() : String(extra?.text || ''),
        jam_token: jamToken,
        media_url: extra?.media_url as string | undefined,
        media_mime: extra?.media_mime as string | undefined,
        duration_ms: extra?.duration_ms as number | undefined,
        file_name: extra?.file_name as string | undefined,
        track: extra?.track as JamTrackPayload | undefined,
      });
      setDmMessages((prev) => [...prev, msg]);
      if (kind === 'text') setDmInput('');
    } catch (e) {
      if (e instanceof JamApiError && e.status === 402) {
        onToast('Jam Pass required to message without an active invite!');
        onOpenJamPass();
        return;
      }
      onToast(e instanceof Error ? e.message : 'Send failed.');
    } finally {
      setSending(false);
    }
  };

  const handlePickMedia = async (file: File | undefined) => {
    if (!file || !activeFriend) return;
    if (file.size > 10 * 1024 * 1024) {
      onToast('Max file size is 10 MB.');
      return;
    }
    setSending(true);
    try {
      const up = await uploadJamMedia(serverWsUrl, file, file.name);
      const kind = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'audio';
      await handleSendDM(kind, {
        media_url: up.media_url,
        media_mime: up.media_mime,
        file_name: file.name,
        text: file.name,
      });
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Media upload failed.');
    } finally {
      setSending(false);
    }
  };

  const startVoiceRecord = async () => {
    if (!activeFriend || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const durMs = Math.max(500, Date.now() - holdStartRef.current);
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        if (blob.size > 500 && durMs >= 600) {
          try {
            const up = await uploadJamMedia(serverWsUrl, blob, `voice_${Date.now()}.webm`);
            await handleSendDM('audio', {
              media_url: up.media_url,
              media_mime: up.media_mime,
              duration_ms: durMs,
              file_name: 'Voice message',
            });
          } catch {
            onToast('Voice note upload failed.');
          }
        }
      };
      recorderRef.current = mr;
      holdStartRef.current = Date.now();
      setRecordSec(0);
      setRecording(true);
      mr.start();
      recordTimerRef.current = window.setInterval(() => {
        setRecordSec(Math.floor((Date.now() - holdStartRef.current) / 1000));
      }, 250);
    } catch {
      onToast('Microphone permission denied.');
    }
  };

  const stopVoiceRecord = () => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    setRecording(false);
    try {
      recorderRef.current?.stop();
    } catch {
      // ignore
    }
    recorderRef.current = null;
  };

  const connectRoom = (code: string, action: 'create' | 'join', mode: 'collaborative' | 'host_only' = 'collaborative') => {
    if (roomWsRef.current) {
      roomWsRef.current.close();
      roomWsRef.current = null;
    }
    const ws = new WebSocket(serverWsUrl);
    roomWsRef.current = ws;

    ws.onopen = () => {
      if (action === 'create') {
        ws.send(
          JSON.stringify({
            type: 'create_room',
            payload: {
              name: myDisplayName || 'Host',
              username: normalizeUsername(myUsername),
              room_mode: mode,
              room_code: code,
              jam_token: jamToken,
            },
          }),
        );
      } else {
        ws.send(
          JSON.stringify({
            type: 'join_room',
            payload: {
              room_code: code.toUpperCase(),
              name: myDisplayName || 'Listener',
              username: normalizeUsername(myUsername),
              jam_token: jamToken,
            },
          }),
        );
      }
    };

    ws.onmessage = (ev) => {
      try {
        const frame = JSON.parse(String(ev.data)) as { type: string; payload?: Record<string, unknown> };
        const p = frame.payload || {};
        if (frame.type === 'room_created' || frame.type === 'sync_state') {
          const rc = String(p.room_code || code).toUpperCase();
          setActiveRoomCode(rc);
          setRoomConnected(true);
          if (frame.type === 'room_created') setIsRoomHost(true);
          if (Array.isArray(p.participants)) setParticipants(p.participants as RoomParticipant[]);
          if (Array.isArray(p.chat_history)) setRoomChat(p.chat_history as RoomChatMessage[]);
          if (p.current_track) {
            onRemoteTrackSync(
              p.current_track as JamTrackPayload,
              Boolean(p.is_playing),
              Number(p.position_ms || 0),
            );
          }
          setSyncError('');
        } else if (frame.type === 'chat_message') {
          setRoomChat((prev) => [...prev, p as unknown as RoomChatMessage]);
        } else if (frame.type === 'user_joined' || frame.type === 'user_left') {
          if (Array.isArray(p.participants)) setParticipants(p.participants as RoomParticipant[]);
        } else if (frame.type === 'sync_playback') {
          if (p.track) {
            onRemoteTrackSync(
              p.track as JamTrackPayload,
              String(p.action) === 'play' || String(p.action) === 'change_track',
              Number(p.position_ms || 0),
            );
          }
        } else if (frame.type === 'error') {
          const msg = String(p.message || p.error || 'Jam error');
          if (/pass/i.test(msg)) {
            onToast(msg);
            onOpenJamPass();
          } else {
            onToast(msg);
          }
        }
      } catch {
        // ignore bad frame
      }
    };

    ws.onclose = () => {
      setRoomConnected(false);
    };
  };

  const leaveRoom = () => {
    roomWsRef.current?.send(JSON.stringify({ type: 'leave_room', payload: {} }));
    roomWsRef.current?.close();
    roomWsRef.current = null;
    setRoomConnected(false);
    setActiveRoomCode('');
    setIsRoomHost(false);
    onToast('Left Jam room.');
  };

  const sendRoomChat = () => {
    if (!roomChatInput.trim() || !roomWsRef.current) return;
    roomWsRef.current.send(
      JSON.stringify({ type: 'send_chat', payload: { kind: 'text', text: roomChatInput.trim() } }),
    );
    setRoomChatInput('');
  };

  const sendPlaybackSync = (action: 'play' | 'pause' | 'skip_next' | 'skip_prev') => {
    if (roomWsRef.current && roomConnected) {
      roomWsRef.current.send(
        JSON.stringify({
          type: 'playback_action',
          payload: {
            action,
            position_ms: Math.round(currentTimeSec * 1000),
            track: currentTrack
              ? {
                  id: currentTrack.id,
                  title: currentTrack.title,
                  artist: currentTrack.artist,
                  album: currentTrack.album,
                  artwork_url: currentTrack.artworkUrl,
                  duration_ms: Math.round(currentTrack.durationSec * 1000),
                  source: currentTrack.source,
                }
              : undefined,
          },
        }),
      );
    }
    if (action === 'play' || action === 'pause') onPlaybackToggle();
    else if (action === 'skip_next') onPlaybackNext();
    else onPlaybackPrev();
  };

  if (!open) return null;

  const isJamAccepted = activeFriend?.jam_invite?.status === 'accepted';
  const showSendArrow = dmInput.trim().length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 backdrop-blur-sm p-0 md:p-4">
      <div
        className="w-full max-w-2xl h-[92dvh] md:h-[84vh] rounded-t-[28px] md:rounded-[28px] border flex flex-col overflow-hidden shadow-2xl"
        style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border-strong)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b shrink-0" style={{ borderColor: 'var(--am-border)' }}>
          <div className="flex items-center gap-2.5 min-w-0">
            {activeFriend ? (
              <button type="button" onClick={() => setActiveFriend(null)} className="p-1.5 rounded-full hover:bg-white/10">
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="w-9 h-9 rounded-full flex items-center justify-center font-extrabold text-xs shrink-0 am-accent-bg">AM</div>
            )}
            <div className="min-w-0">
              <div className="font-bold text-sm truncate">
                {activeFriend ? activeFriend.display_name : 'AshharMusic Jam'}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider truncate am-accent-text">
                {activeFriend
                  ? `@${activeFriend.username}${isJamAccepted ? ' · Jam Live' : ''}`
                  : `Listen Together · ${activeRoomCount} active rooms`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeFriend && (
              <button
                type="button"
                onClick={() => handleSendInvite(activeFriend)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold ${isJamAccepted ? 'am-rainbow-btn text-white' : 'am-accent-bg'}`}
              >
                {isJamAccepted ? 'JAM LIVE' : 'Invite'}
              </button>
            )}
            {roomConnected && (
              <button
                type="button"
                onClick={leaveRoom}
                className="px-2.5 py-1.5 rounded-full text-[11px] font-bold bg-red-500/20 text-red-300 flex items-center gap-1"
                title="End / Leave Jam Session"
              >
                <LogOut className="w-3.5 h-3.5" /> End
              </button>
            )}
            <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* If inside Friend DM Chat pane (SINGLE main window!) */}
        {activeFriend ? (
          <>
            {/* Inline Live Synced Mini-Player Strip */}
            {currentTrack && (
              <div className="px-4 py-2 border-b flex items-center gap-2.5 shrink-0" style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}>
                <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 am-surface-high">
                  {currentTrack.artworkUrl ? <img src={currentTrack.artworkUrl} alt="" className="w-full h-full object-cover" /> : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold truncate">{currentTrack.title}</div>
                  <div className="text-[10px] truncate" style={{ color: 'var(--am-text-muted)' }}>
                    {activeRoomCode ? `Room ${activeRoomCode} · Synced` : currentTrack.artist}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => sendPlaybackSync('skip_prev')} className="p-1.5 rounded-full hover:bg-white/10">
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => sendPlaybackSync(isPlaying ? 'pause' : 'play')} className="w-7 h-7 rounded-full flex items-center justify-center am-accent-bg">
                    {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
                  </button>
                  <button type="button" onClick={() => sendPlaybackSync('skip_next')} className="p-1.5 rounded-full hover:bg-white/10">
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* WhatsApp/IG style DM Messages */}
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2.5">
              {dmMessages.length === 0 ? (
                <div className="my-auto text-center text-xs" style={{ color: 'var(--am-text-muted)' }}>
                  Say hi, share a song, or tap <strong>Invite</strong> to listen together with a live Rainbow Ring!
                </div>
              ) : (
                dmMessages.map((m) => {
                  const mine = normalizeUsername(m.from) === normalizeUsername(myUsername);
                  return (
                    <div key={m.id} className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'}`}>
                      {!mine && (
                        <div className="w-7 h-7 rounded-full overflow-hidden shrink-0 am-surface-high flex items-center justify-center text-[10px] font-bold">
                          {safeMediaUrl(activeFriend.avatar_url || m.avatar_url) ? (
                            <img src={safeMediaUrl(activeFriend.avatar_url || m.avatar_url)} alt="" className="w-full h-full object-cover" />
                          ) : (
                            activeFriend.display_name.slice(0, 1).toUpperCase()
                          )}
                        </div>
                      )}
                      <div
                        className="max-w-[76%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed border"
                        style={
                          mine
                            ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)', borderColor: 'transparent' }
                            : { background: 'var(--am-surface-high)', borderColor: 'var(--am-border)' }
                        }
                      >
                        {m.kind === 'image' && safeMediaUrl(m.media_url) && (
                          <img src={safeMediaUrl(m.media_url)} alt={m.file_name || 'Image'} className="rounded-xl max-h-56 mb-1.5 object-cover" />
                        )}
                        {m.kind === 'video' && safeMediaUrl(m.media_url) && (
                          <video src={safeMediaUrl(m.media_url)} controls className="rounded-xl max-h-56 mb-1.5 w-full" />
                        )}
                        {m.kind === 'audio' && safeMediaUrl(m.media_url) && (
                          <audio src={safeMediaUrl(m.media_url)} controls className="h-8 max-w-[210px] mb-1" />
                        )}
                        {m.kind === 'track' && m.track && (
                          <div className="flex items-center gap-2 p-2 rounded-xl bg-black/20 mb-1">
                            <Music2 className="w-4 h-4 shrink-0" />
                            <div className="min-w-0">
                              <div className="font-bold truncate">{m.track.title}</div>
                              <div className="text-[10px] opacity-80 truncate">{m.track.artist}</div>
                            </div>
                          </div>
                        )}
                        {m.text && <div>{m.text}</div>}
                        <div className="text-[9px] opacity-65 text-right mt-0.5 tabular-nums">{fmtTime(m.timestamp)}</div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={dmEndRef} />
            </div>

            {/* WhatsApp-style Input Bar with Triple-State JAM <-> Send <-> Mic Morph */}
            <div className="p-3 border-t flex items-center gap-2 shrink-0" style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)', paddingBottom: 'calc(var(--safe-bottom) + 12px)' }}>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*,audio/*"
                className="hidden"
                onChange={(e) => {
                  handlePickMedia(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2.5 rounded-full hover:bg-white/10"
                title="Send photo/video/audio"
              >
                <ImageIcon className="w-4 h-4" />
              </button>
              {currentTrack && (
                <button
                  type="button"
                  onClick={() =>
                    handleSendDM('track', {
                      text: `Shared: ${currentTrack.title}`,
                      track: {
                        id: currentTrack.id,
                        title: currentTrack.title,
                        artist: currentTrack.artist,
                        album: currentTrack.album,
                        artwork_url: currentTrack.artworkUrl,
                        duration_ms: Math.round(currentTrack.durationSec * 1000),
                        source: currentTrack.source,
                      },
                    })
                  }
                  className="p-2.5 rounded-full hover:bg-white/10 am-accent-text"
                  title="Share playing song"
                >
                  <Music2 className="w-4 h-4" />
                </button>
              )}
              <input
                type="text"
                value={recording ? `● Recording ${recordSec}s… release to send` : dmInput}
                readOnly={recording}
                onChange={(e) => setDmInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && showSendArrow) handleSendDM('text');
                }}
                placeholder="Message or hold JAM to record…"
                className="flex-1 rounded-full px-4 py-2.5 text-sm border outline-none"
                style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)', color: 'var(--am-text)' }}
              />
              <button
                type="button"
                disabled={sending}
                onClick={() => {
                  if (didLongPressRef.current) {
                    didLongPressRef.current = false;
                    return;
                  }
                  if (showSendArrow) handleSendDM('text');
                  else if (isJamAccepted && activeFriend) {
                    handleSendInvite(activeFriend);
                  } else if (activeFriend) {
                    onToast(`Tap Invite above — JAM unlocks when @${activeFriend.username} accepts!`);
                  }
                }}
                onPointerDown={() => {
                  if (showSendArrow) return;
                  didLongPressRef.current = false;
                  holdDelayRef.current = window.setTimeout(() => {
                    didLongPressRef.current = true;
                    holdStartRef.current = Date.now();
                    startVoiceRecord();
                  }, 260);
                }}
                onPointerUp={() => {
                  if (holdDelayRef.current) {
                    window.clearTimeout(holdDelayRef.current);
                    holdDelayRef.current = null;
                  }
                  if (recording) stopVoiceRecord();
                }}
                onPointerLeave={() => {
                  if (holdDelayRef.current) {
                    window.clearTimeout(holdDelayRef.current);
                    holdDelayRef.current = null;
                  }
                  if (recording) stopVoiceRecord();
                }}
                onPointerCancel={() => {
                  if (holdDelayRef.current) {
                    window.clearTimeout(holdDelayRef.current);
                    holdDelayRef.current = null;
                  }
                  if (recording) stopVoiceRecord();
                }}
                className={`h-10 px-4 rounded-full font-extrabold text-xs flex items-center justify-center gap-1 transition-all shrink-0 select-none ${
                  recording
                    ? 'bg-red-500 text-white scale-110'
                    : showSendArrow
                      ? 'am-accent-bg'
                      : isJamAccepted
                        ? 'am-rainbow-btn text-white shadow-lg'
                        : 'am-surface-highest border'
                }`}
                style={!showSendArrow && !isJamAccepted && !recording ? { borderColor: 'var(--am-border-strong)' } : undefined}
              >
                {recording ? (
                  <Mic className="w-4 h-4" />
                ) : showSendArrow ? (
                  <Send className="w-4 h-4" />
                ) : (
                  'JAM'
                )}
              </button>
            </div>
          </>
        ) : (
          /* Main Jam Hub: Chats | Rooms */
          <>
            <div className="px-4 pt-3 shrink-0">
              <div className="flex p-1 rounded-2xl border" style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}>
                {(['chats', 'rooms'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className="flex-1 py-2 rounded-xl text-xs font-bold transition-all"
                    style={tab === t ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' } : { color: 'var(--am-text-muted)' }}
                  >
                    {t === 'chats' ? `Friends & Chats (${friends.length})` : 'Join / Create Room'}
                  </button>
                ))}
              </div>
              {syncError && <div className="text-[11px] text-amber-300 mt-2 px-1">{syncError}</div>}
            </div>

            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
              {tab === 'chats' && (
                <>
                  {editingProfile || normalizeUsername(myUsername).length < 3 ? (
                    <div className="p-4 rounded-2xl border flex flex-col gap-2.5" style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-accent)' }}>
                      <div className="text-sm font-bold">Set your FREE @username</div>
                      <p className="text-[11px]" style={{ color: 'var(--am-text-muted)' }}>
                        First @username is free. Add friends permanently &amp; listen together without room codes.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          placeholder="Display Name"
                          className="rounded-xl px-3 py-2 text-xs border outline-none"
                          style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}
                        />
                        <input
                          value={draftUser}
                          onChange={(e) => setDraftUser(e.target.value)}
                          placeholder="@username"
                          className="rounded-xl px-3 py-2 text-xs border outline-none"
                          style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}
                        />
                      </div>
                      <button type="button" onClick={handleSaveProfile} className="py-2 rounded-xl text-xs font-bold am-accent-bg">
                        Save Profile
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between px-3 py-2 rounded-2xl border" style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}>
                      <div className="text-xs">
                        <span className="font-bold">{myDisplayName}</span>{' '}
                        <span className="am-accent-text">@{normalizeUsername(myUsername)}</span>
                      </div>
                      <button type="button" onClick={() => setEditingProfile(true)} className="text-[11px] font-semibold hover:underline" style={{ color: 'var(--am-text-muted)' }}>
                        Edit
                      </button>
                    </div>
                  )}

                  {/* Add Friend Search */}
                  <div className="flex gap-2">
                    <div className="flex-1 flex items-center gap-2 rounded-2xl px-3 border" style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}>
                      <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--am-text-muted)' }} />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSearchUsers();
                        }}
                        placeholder="Search @username to add friend…"
                        className="flex-1 bg-transparent py-2.5 text-xs outline-none"
                      />
                    </div>
                    <button type="button" onClick={handleSearchUsers} className="px-3.5 rounded-2xl text-xs font-bold am-accent-bg">
                      Find
                    </button>
                  </div>

                  {searchResults.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      {searchResults.map((u) => (
                        <div key={u.username} className="flex items-center justify-between p-2.5 rounded-2xl border" style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}>
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{u.display_name}</div>
                            <div className="text-[10px]" style={{ color: 'var(--am-text-muted)' }}>@{u.username}</div>
                          </div>
                          <button type="button" onClick={() => handleSendFriendReq(u.username)} className="px-3 py-1.5 rounded-full text-[11px] font-bold am-accent-bg flex items-center gap-1">
                            <UserPlus className="w-3 h-3" /> Add
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {incomingReqs.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider am-accent-text">Friend Requests</div>
                      {incomingReqs.map((r) => (
                        <div key={r.from} className="flex items-center justify-between p-2.5 rounded-2xl border" style={{ background: 'rgba(var(--am-accent-rgb), 0.1)', borderColor: 'rgba(var(--am-accent-rgb), 0.35)' }}>
                          <div className="text-xs font-semibold">@{r.from}</div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => respondFriendRequest(serverWsUrl, myUsername, r.from, true).then(refreshSocial)}
                              className="px-3 py-1 rounded-full text-[11px] font-bold am-accent-bg"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => respondFriendRequest(serverWsUrl, myUsername, r.from, false).then(refreshSocial)}
                              className="px-3 py-1 rounded-full text-[11px] font-semibold bg-white/10"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {friends.length === 0 ? (
                    <div className="py-8 text-center text-xs" style={{ color: 'var(--am-text-muted)' }}>
                      No friends added yet. Search a friend&apos;s @username above!
                    </div>
                  ) : (
                    friends.map((f) => {
                      const live = f.jam_invite?.status === 'accepted';
                      const pendingRecv = f.jam_invite?.status === 'pending_received';
                      return (
                        <div
                          key={f.username}
                          onClick={() => openFriendChat(f)}
                          className="flex items-center gap-3 p-3 rounded-2xl border cursor-pointer hover:opacity-95"
                          style={{ background: 'var(--am-surface-low)', borderColor: live ? 'rgba(139,92,246,0.55)' : 'var(--am-border)' }}
                        >
                          <div className={live ? 'am-rainbow-ring shrink-0' : 'shrink-0'}>
                            <div className="w-11 h-11 rounded-full overflow-hidden am-surface-high flex items-center justify-center font-bold text-sm">
                              {safeMediaUrl(f.avatar_url) ? (
                                <img src={safeMediaUrl(f.avatar_url)} alt="" className="w-full h-full object-cover" />
                              ) : (
                                f.display_name.slice(0, 1).toUpperCase()
                              )}
                            </div>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold truncate">{f.display_name}</span>
                              {f.online && <span className="w-2 h-2 rounded-full bg-emerald-400" />}
                            </div>
                            <div className="text-[11px] truncate" style={{ color: 'var(--am-text-muted)' }}>
                              {pendingRecv ? '🎵 Invited you to Jam!' : f.last_message || `@${f.username}`}
                            </div>
                          </div>
                          {pendingRecv ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRespondInvite(f, true);
                              }}
                              className="px-3 py-1.5 rounded-full text-[11px] font-bold am-rainbow-btn text-white"
                            >
                              Join Jam
                            </button>
                          ) : (f.unread_count || 0) > 0 ? (
                            <span className="w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center am-accent-bg">
                              {f.unread_count}
                            </span>
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </>
              )}

              {tab === 'rooms' && (
                <div className="flex flex-col gap-4">
                  <div className="flex p-1 rounded-xl border" style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}>
                    <button
                      type="button"
                      onClick={() => setRoomSubTab('join')}
                      className="flex-1 py-2 rounded-lg text-xs font-bold"
                      style={roomSubTab === 'join' ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' } : { color: 'var(--am-text-muted)' }}
                    >
                      Join Room (Free)
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoomSubTab('create')}
                      className="flex-1 py-2 rounded-lg text-xs font-bold"
                      style={roomSubTab === 'create' ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' } : { color: 'var(--am-text-muted)' }}
                    >
                      Create Room
                    </button>
                  </div>

                  {roomSubTab === 'join' ? (
                    <div className="flex flex-col gap-3">
                      <input
                        type="text"
                        value={roomCodeInput}
                        onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                        placeholder="Enter 6-character code (e.g. X2DST7)"
                        className="rounded-2xl px-4 py-3.5 text-center font-mono text-lg tracking-[0.25em] border outline-none"
                        style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (roomCodeInput.length < 4) {
                            onToast('Enter a valid room code.');
                            return;
                          }
                          connectRoom(roomCodeInput, 'join');
                        }}
                        className="py-3 rounded-2xl text-sm font-bold am-accent-bg"
                      >
                        Join Jam Room
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            ['collaborative', 'Collaborative', 'Everyone controls playback'],
                            ['host_only', 'Host Only', 'Only you control songs'],
                          ] as const
                        ).map(([id, title, sub]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setRoomMode(id)}
                            className="p-3 rounded-2xl border text-left"
                            style={{
                              background: roomMode === id ? 'rgba(var(--am-accent-rgb), 0.14)' : 'var(--am-surface-low)',
                              borderColor: roomMode === id ? 'var(--am-accent)' : 'var(--am-border)',
                            }}
                          >
                            <div className="text-xs font-bold flex items-center gap-1">
                              {roomMode === id && <Check className="w-3.5 h-3.5 am-accent-text" />} {title}
                            </div>
                            <div className="text-[10px] mt-0.5" style={{ color: 'var(--am-text-muted)' }}>{sub}</div>
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (!hasJamPass) {
                            onToast('Jam Pass (₹11 / 3 hours) required to create a room.');
                            onOpenJamPass();
                            return;
                          }
                          const code = genRoomCode();
                          setGeneratedCode(code);
                          connectRoom(code, 'create', roomMode);
                        }}
                        className="py-3 rounded-2xl text-sm font-bold am-accent-bg flex items-center justify-center gap-2"
                      >
                        <Radio className="w-4 h-4" /> Generate Code
                      </button>

                      {generatedCode && (
                        <div className="p-4 rounded-2xl border flex items-center justify-between" style={{ background: 'rgba(var(--am-accent-rgb), 0.1)', borderColor: 'var(--am-accent)' }}>
                          <div>
                            <div className="text-[10px] uppercase font-bold am-accent-text">Share Room Code</div>
                            <div className="font-mono text-2xl font-extrabold tracking-[0.25em]">{generatedCode}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(generatedCode);
                              onToast(`Copied code ${generatedCode}!`);
                            }}
                            className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {roomConnected && (
                    <div className="p-3.5 rounded-2xl border flex flex-col gap-2.5" style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold am-accent-text">Live Room {activeRoomCode}</span>
                        <span className="flex items-center gap-1" style={{ color: 'var(--am-text-muted)' }}>
                          <Users className="w-3.5 h-3.5" /> {participants.length || 1} {isRoomHost ? '· Host' : ''}
                        </span>
                      </div>
                      <div className="max-h-40 overflow-y-auto flex flex-col gap-1.5">
                        {roomChat.map((cm) => (
                          <div key={cm.id} className="text-xs px-2.5 py-1.5 rounded-xl bg-white/5">
                            <span className="font-bold am-accent-text">{cm.user_name}: </span>
                            <span>{cm.text}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={roomChatInput}
                          onChange={(e) => setRoomChatInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') sendRoomChat();
                          }}
                          placeholder="Chat in room…"
                          className="flex-1 rounded-full px-3.5 py-2 text-xs border outline-none"
                          style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}
                        />
                        <button type="button" onClick={sendRoomChat} className="px-3 rounded-full am-accent-bg">
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
