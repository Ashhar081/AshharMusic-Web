import { DMMessage, FriendRequestRecord, FriendSummary, JamInviteState, JamTrackPayload, SocialUser } from '../types';
import { JAM_DEFAULT_HTTP } from './constants';

export function httpBaseFromWs(wsUrl: string): string {
  const clean = (wsUrl || '').trim();
  if (!clean) return JAM_DEFAULT_HTTP;
  if (clean.startsWith('wss://')) {
    return clean.replace(/^wss:\/\//, 'https://').replace(/\/ws.*$/, '');
  }
  if (clean.startsWith('ws://')) {
    return clean.replace(/^ws:\/\//, 'http://').replace(/\/ws.*$/, '');
  }
  return clean.replace(/\/+$/, '');
}

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_.]/g, '')
    .slice(0, 24);
}

export class JamApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code = '') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function jamFetch<T>(base: string, path: string, init?: RequestInit, timeoutMs = 15_000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(init?.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers || {}),
      },
    });
  } finally {
    window.clearTimeout(timer);
  }
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = {};
  }
  if (!res.ok) {
    throw new JamApiError(
      String(json.error || `Jam server HTTP ${res.status}`),
      res.status,
      String(json.code || ''),
    );
  }
  return json as T;
}

export async function registerSocialProfile(
  wsUrl: string,
  username: string,
  displayName: string,
  avatarUrl = '',
): Promise<SocialUser> {
  const base = httpBaseFromWs(wsUrl);
  const res = await jamFetch<{ user: SocialUser }>(base, '/api/social/register', {
    method: 'POST',
    body: JSON.stringify({
      username: normalizeUsername(username),
      display_name: displayName.trim() || 'Listener',
      avatar_url: avatarUrl.trim(),
    }),
  });
  return res.user;
}

export async function searchSocialUsers(wsUrl: string, query: string, me: string): Promise<SocialUser[]> {
  const base = httpBaseFromWs(wsUrl);
  const params = new URLSearchParams({ q: query.trim(), me: normalizeUsername(me) });
  const res = await jamFetch<{ users?: SocialUser[] }>(base, `/api/social/users/search?${params.toString()}`);
  return res.users || [];
}

export async function fetchSocialSnapshot(wsUrl: string, me: string): Promise<{
  friends: FriendSummary[];
  incoming_requests: FriendRequestRecord[];
  outgoing_requests: FriendRequestRecord[];
}> {
  const base = httpBaseFromWs(wsUrl);
  const params = new URLSearchParams({ me: normalizeUsername(me) });
  const res = await jamFetch<{
    friends?: FriendSummary[];
    incoming_requests?: FriendRequestRecord[];
    outgoing_requests?: FriendRequestRecord[];
  }>(base, `/api/social/friends?${params.toString()}`);
  return {
    friends: res.friends || [],
    incoming_requests: res.incoming_requests || [],
    outgoing_requests: res.outgoing_requests || [],
  };
}

export async function sendFriendRequest(wsUrl: string, from: string, to: string): Promise<{ auto_accepted: boolean }> {
  const base = httpBaseFromWs(wsUrl);
  return jamFetch<{ auto_accepted: boolean }>(base, '/api/social/friends/request', {
    method: 'POST',
    body: JSON.stringify({ from: normalizeUsername(from), to: normalizeUsername(to) }),
  });
}

export async function respondFriendRequest(wsUrl: string, me: string, from: string, accept: boolean): Promise<void> {
  const base = httpBaseFromWs(wsUrl);
  await jamFetch(base, '/api/social/friends/respond', {
    method: 'POST',
    body: JSON.stringify({ me: normalizeUsername(me), from: normalizeUsername(from), accept }),
  });
}

export async function fetchChatHistory(wsUrl: string, me: string, friend: string): Promise<{
  messages: DMMessage[];
  jam_invite: JamInviteState;
  session_allows_free: boolean;
}> {
  const base = httpBaseFromWs(wsUrl);
  const params = new URLSearchParams({ me: normalizeUsername(me) });
  const res = await jamFetch<{
    messages?: DMMessage[];
    jam_invite?: JamInviteState;
    session_allows_free?: boolean;
  }>(base, `/api/social/chats/${encodeURIComponent(normalizeUsername(friend))}?${params.toString()}`);
  return {
    messages: res.messages || [],
    jam_invite: res.jam_invite || { status: 'none' },
    session_allows_free: Boolean(res.session_allows_free),
  };
}

export async function markChatRead(wsUrl: string, me: string, friend: string): Promise<void> {
  const base = httpBaseFromWs(wsUrl);
  const params = new URLSearchParams({ me: normalizeUsername(me) });
  await jamFetch(base, `/api/social/chats/${encodeURIComponent(normalizeUsername(friend))}/read?${params.toString()}`, {
    method: 'POST',
  }).catch(() => {});
}

export async function sendDMMessage(
  wsUrl: string,
  payload: {
    from: string;
    to: string;
    kind: string;
    text?: string;
    jam_token?: string;
    media_url?: string;
    media_mime?: string;
    duration_ms?: number;
    file_name?: string;
    track?: JamTrackPayload;
  },
): Promise<DMMessage> {
  const base = httpBaseFromWs(wsUrl);
  const res = await jamFetch<{ message: DMMessage }>(
    base,
    `/api/social/chats/${encodeURIComponent(normalizeUsername(payload.to))}/send`,
    {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        from: normalizeUsername(payload.from),
        to: normalizeUsername(payload.to),
      }),
    },
  );
  return res.message;
}

export async function sendJamInvite(wsUrl: string, from: string, to: string, jamToken: string, roomCode: string): Promise<JamInviteState> {
  const base = httpBaseFromWs(wsUrl);
  const res = await jamFetch<{ jam_invite: JamInviteState }>(base, '/api/social/invites/send', {
    method: 'POST',
    body: JSON.stringify({
      from: normalizeUsername(from),
      to: normalizeUsername(to),
      jam_token: jamToken,
      room_code: roomCode,
    }),
  });
  return res.jam_invite;
}

export async function respondJamInvite(wsUrl: string, me: string, from: string, accept: boolean): Promise<JamInviteState> {
  const base = httpBaseFromWs(wsUrl);
  const res = await jamFetch<{ jam_invite: JamInviteState }>(base, '/api/social/invites/respond', {
    method: 'POST',
    body: JSON.stringify({ me: normalizeUsername(me), from: normalizeUsername(from), accept }),
  });
  return res.jam_invite;
}

export async function endJamInvite(wsUrl: string, me: string, friend: string): Promise<void> {
  const base = httpBaseFromWs(wsUrl);
  await jamFetch(base, '/api/social/invites/end', {
    method: 'POST',
    body: JSON.stringify({ me: normalizeUsername(me), friend: normalizeUsername(friend) }),
  });
}

export async function uploadJamMedia(wsUrl: string, file: Blob, filename: string): Promise<{ media_url: string; media_mime: string }> {
  const base = httpBaseFromWs(wsUrl);
  const form = new FormData();
  form.append('file', file, filename);
  const res = await jamFetch<{ media_url?: string; url?: string; mime?: string; media_mime?: string }>(base, '/api/jam/media', {
    method: 'POST',
    body: form,
  });
  const rawUrl = res.media_url || res.url || '';
  const fullUrl = rawUrl.startsWith('http') ? rawUrl : `${base}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
  return {
    media_url: fullUrl,
    media_mime: res.media_mime || res.mime || file.type || 'application/octet-stream',
  };
}

export async function fetchRoomCounts(wsUrl: string): Promise<number> {
  try {
    const base = httpBaseFromWs(wsUrl);
    const res = await jamFetch<{ rooms?: unknown[]; active_rooms?: number }>(base, '/rooms');
    return Array.isArray(res.rooms) ? res.rooms.length : Number(res.active_rooms || 0);
  } catch {
    return 0;
  }
}
