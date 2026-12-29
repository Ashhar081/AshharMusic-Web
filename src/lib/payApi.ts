import { AccountState, SubscriptionState } from '../types';
import { PAY_BASE_URL, PLAN_JAM_3H, PLAN_PRO_MONTHLY } from './constants';

export interface QrRectModule {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Safely parses QR SVG rectangles into pure numeric coordinates (never injects raw HTML/SVG). */
export function parseQrSvgRects(svg: string | undefined): { viewBox: number; modules: QrRectModule[] } {
  if (!svg) return { viewBox: 280, modules: [] };
  const vbMatch = /viewBox="0 0 ([0-9.]+) ([0-9.]+)"/.exec(svg);
  const viewBox = vbMatch ? Number(vbMatch[1]) || 280 : 280;
  const rectRegex = /<rect x="([0-9.]+)" y="([0-9.]+)" width="([0-9.]+)" height="([0-9.]+)" fill="#0f172a"\s*\/>/g;
  const modules: QrRectModule[] = [];
  let m: RegExpExecArray | null;
  while ((m = rectRegex.exec(svg)) !== null) {
    modules.push({ x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), h: Number(m[4]) });
  }
  return { viewBox, modules };
}

async function payFetch<T>(path: string, init?: RequestInit, timeoutMs = 15_000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${PAY_BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers || {}),
      },
    });
  } catch {
    throw new Error('Could not connect from browser right now. Please try again in a moment or use AshharMusic Android.');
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
    throw new Error(String(json.error || `Request failed (HTTP ${res.status})`));
  }
  return json as T;
}

export async function loginAccount(identifier: string, password: string): Promise<AccountState> {
  const res = await payFetch<{
    token?: string;
    customerId?: string;
    fullName?: string;
    phoneNumber?: string;
    customer?: { id?: string; name?: string; email?: string; mobileNumber?: string };
  }>('/api/v1/customer/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: identifier.trim(), password }),
  });
  const token = res.token || '';
  const id = res.customer?.id || res.customerId || '';
  if (!token || !id) throw new Error('Invalid server session response.');
  return {
    signedIn: true,
    customerId: id,
    name: res.customer?.name || res.fullName || 'Listener',
    email: res.customer?.email || '',
    mobileNumber: res.customer?.mobileNumber || res.phoneNumber || '',
    sessionToken: token,
  };
}

export async function registerAccount(
  name: string,
  email: string,
  mobileNumber: string,
  password: string,
): Promise<AccountState> {
  const cleanMobile = mobileNumber.replace(/\D/g, '').slice(-10);
  const res = await payFetch<{
    token?: string;
    customerId?: string;
    fullName?: string;
    phoneNumber?: string;
    customer?: { id?: string; name?: string; email?: string; mobileNumber?: string };
  }>('/api/v1/customer/register', {
    method: 'POST',
    body: JSON.stringify({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      mobileNumber: cleanMobile,
      password,
    }),
  });
  const token = res.token || '';
  const id = res.customer?.id || res.customerId || '';
  if (!token || !id) throw new Error('Invalid server session response.');
  return {
    signedIn: true,
    customerId: id,
    name: res.customer?.name || res.fullName || name.trim(),
    email: res.customer?.email || email.trim().toLowerCase(),
    mobileNumber: res.customer?.mobileNumber || res.phoneNumber || cleanMobile,
    sessionToken: token,
  };
}

export async function logoutAccount(token: string): Promise<void> {
  if (!token) return;
  await payFetch('/api/v1/customer/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: '{}',
  }).catch(() => {});
}

export async function fetchSubscriptionStatus(subscriberId: string, prev: SubscriptionState): Promise<SubscriptionState> {
  const root = await payFetch<Record<string, unknown>>(
    `/api/v1/subscriptions/status?subscriberId=${encodeURIComponent(subscriberId)}`,
  );
  const proObj = (root.pro as Record<string, unknown>) || {};
  const jamObj = (root.jamPass as Record<string, unknown>) || {};
  const subObj = (root.subscription as Record<string, unknown>) || {};
  return {
    ...prev,
    subscriberId,
    subscriptionId: String(subObj.id || prev.subscriptionId || '') || undefined,
    orderId: String(subObj.orderId || prev.orderId || '') || undefined,
    activePlanId:
      (subObj.planId === PLAN_JAM_3H ? PLAN_JAM_3H : PLAN_PRO_MONTHLY),
    status: String(root.status || 'NONE'),
    active: Boolean(proObj.active ?? root.active),
    jamPassActive: Boolean(jamObj.active),
    jamPassStatus: String(jamObj.status || 'NONE'),
    jamPassExpiresAt: jamObj.expiresAt ? String(jamObj.expiresAt) : undefined,
    jamPassSecondsRemaining: Number(jamObj.secondsRemaining || 0),
    jamPassToken: jamObj.active && jamObj.jamPassToken ? String(jamObj.jamPassToken) : undefined,
    payeeVpa: String(root.payeeVpa || prev.payeeVpa || ''),
    autoVerificationReady: Boolean(root.autoVerificationReady),
    onlineObserversCount: Number(root.onlineObserversCount || 0),
    expiresAt: proObj.expiresAt ? String(proObj.expiresAt) : prev.expiresAt,
    daysRemaining: Number(proObj.daysRemaining || 0),
  };
}

export async function startUpiCheckout(
  subscriberId: string,
  subscriberName: string,
  planId: 'ashharmusic_pro_monthly' | 'ashharmusic_jam_3h',
  prev: SubscriptionState,
): Promise<SubscriptionState> {
  const root = await payFetch<Record<string, unknown>>('/api/v1/subscriptions/checkout', {
    method: 'POST',
    body: JSON.stringify({
      subscriberId,
      subscriberName: subscriberName || 'AshharMusic Listener',
      planId,
    }),
  });
  return {
    ...prev,
    subscriberId,
    subscriptionId: root.subscriptionId ? String(root.subscriptionId) : prev.subscriptionId,
    orderId: root.orderId ? String(root.orderId) : prev.orderId,
    activePlanId: root.planId === PLAN_JAM_3H ? PLAN_JAM_3H : PLAN_PRO_MONTHLY,
    status: String(root.status || 'PENDING_PAYMENT'),
    amountRupees: String(root.amountRupees || '11.00'),
    payeeVpa: String(root.payeeVpa || prev.payeeVpa || ''),
    upiUri: root.upiUri ? String(root.upiUri) : undefined,
    qrSvg: root.qrSvg ? String(root.qrSvg) : undefined,
    billingNotice: root.billingNotice ? String(root.billingNotice) : prev.billingNotice,
  };
}
