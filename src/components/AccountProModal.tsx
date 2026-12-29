import { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Crown, ExternalLink, LogOut, QrCode, Radio, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { AccountState, SubscriptionState } from '../types';
import { PLAN_JAM_3H, PLAN_PRO_MONTHLY, RELEASES_URL } from '../lib/constants';
import {
  fetchSubscriptionStatus,
  loginAccount,
  logoutAccount,
  parseQrSvgRects,
  registerAccount,
  startUpiCheckout,
} from '../lib/payApi';

interface AccountProModalProps {
  open: boolean;
  initialTab?: 'account' | 'plans';
  initialPlan?: 'ashharmusic_pro_monthly' | 'ashharmusic_jam_3h';
  account: AccountState;
  subscription: SubscriptionState;
  subscriberId: string;
  onClose: () => void;
  onAccountChange: (next: AccountState) => void;
  onSubscriptionChange: (next: SubscriptionState) => void;
  onToast: (msg: string) => void;
}

export function AccountProModal({
  open,
  initialTab = 'account',
  initialPlan = PLAN_PRO_MONTHLY,
  account,
  subscription,
  subscriberId,
  onClose,
  onAccountChange,
  onSubscriptionChange,
  onToast,
}: AccountProModalProps) {
  const [tab, setTab] = useState<'account' | 'plans'>(initialTab);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<'ashharmusic_pro_monthly' | 'ashharmusic_jam_3h'>(initialPlan);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setSelectedPlan(initialPlan);
      setErrorMsg('');
    }
  }, [open, initialTab, initialPlan]);

  // Auto-poll every 2.5s while awaiting zero-UTR exact-paise verification
  useEffect(() => {
    if (!open) return;
    if (subscription.status !== 'PENDING_PAYMENT' && subscription.status !== 'PENDING_VERIFICATION') return;
    const id = window.setInterval(() => {
      fetchSubscriptionStatus(subscriberId, subscription)
        .then((next) => onSubscriptionChange(next))
        .catch(() => {});
    }, 2500);
    return () => window.clearInterval(id);
  }, [open, subscription, subscriberId, onSubscriptionChange]);

  if (!open) return null;

  const qr = parseQrSvgRects(subscription.qrSvg);

  const handleLogin = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const acc = await loginAccount(identifier, password);
      onAccountChange(acc);
      setPassword('');
      onToast(`Welcome back, ${acc.name}!`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Login failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignup = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const acc = await registerAccount(name, email, mobile, password);
      onAccountChange(acc);
      setPassword('');
      onToast(`Account created for ${acc.name}!`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Sign up failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    await logoutAccount(account.sessionToken);
    onAccountChange({ signedIn: false, customerId: '', name: '', email: '', mobileNumber: '', sessionToken: '' });
    onToast('Signed out.');
    setBusy(false);
  };

  const handleRefreshSub = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const next = await fetchSubscriptionStatus(subscriberId, subscription);
      onSubscriptionChange(next);
      onToast('Subscription status refreshed.');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Could not refresh status.');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckout = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const next = await startUpiCheckout(
        subscriberId,
        account.name || 'AshharMusic Listener',
        selectedPlan,
        subscription,
      );
      onSubscriptionChange(next);
      onToast(`UPI order ready for ₹${next.amountRupees}. Pay exact amount to auto-activate!`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Checkout unavailable from browser right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 backdrop-blur-sm p-0 md:p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[92vh] rounded-t-[28px] md:rounded-[28px] border flex flex-col overflow-hidden shadow-2xl"
        style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border-strong)' }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--am-border)' }}>
          <div className="flex items-center gap-2.5">
            <Crown className="w-5 h-5 am-accent-text" />
            <h2 className="font-bold text-base">Account &amp; AshharMusic Passes</h2>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-4">
          <div className="flex p-1 rounded-2xl border" style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}>
            {(['account', 'plans'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTab(t);
                  setErrorMsg('');
                }}
                className="flex-1 py-2 rounded-xl text-xs font-bold transition-all"
                style={tab === t ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' } : { color: 'var(--am-text-muted)' }}
              >
                {t === 'account' ? 'Account' : 'Pro & Jam Pass (₹11)'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-y-auto p-5 flex flex-col gap-4">
          {errorMsg && (
            <div className="p-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 text-amber-200 text-xs leading-relaxed">
              {errorMsg}
            </div>
          )}

          {tab === 'account' && (
            account.signedIn ? (
              <div className="flex flex-col gap-3">
                <div className="p-4 rounded-2xl border flex items-center gap-3" style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}>
                  <div className="w-12 h-12 rounded-full flex items-center justify-center font-extrabold am-accent-bg">
                    {(account.name || 'AM').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-sm truncate">{account.name}</div>
                    <div className="text-xs truncate" style={{ color: 'var(--am-text-muted)' }}>{account.email}</div>
                    <div className="text-[11px] mt-0.5 am-accent-text">
                      {subscription.active ? `Pro Active · ${subscription.daysRemaining}d left` : subscription.jamPassActive ? 'Jam Pass Active' : 'Free Plan'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRefreshSub}
                  disabled={busy}
                  className="py-2.5 rounded-2xl text-sm font-semibold border flex items-center justify-center gap-2"
                  style={{ background: 'var(--am-surface-high)', borderColor: 'var(--am-border)' }}
                >
                  <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} /> Refresh Pass Status
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={busy}
                  className="py-2.5 rounded-2xl text-sm font-semibold border border-red-500/30 text-red-400 flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAuthMode('login')}
                    className="flex-1 py-2 rounded-xl text-xs font-bold border"
                    style={
                      authMode === 'login'
                        ? { borderColor: 'var(--am-accent)', background: 'rgba(var(--am-accent-rgb), 0.14)', color: 'var(--am-accent)' }
                        : { borderColor: 'var(--am-border)', color: 'var(--am-text-muted)' }
                    }
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('signup')}
                    className="flex-1 py-2 rounded-xl text-xs font-bold border"
                    style={
                      authMode === 'signup'
                        ? { borderColor: 'var(--am-accent)', background: 'rgba(var(--am-accent-rgb), 0.14)', color: 'var(--am-accent)' }
                        : { borderColor: 'var(--am-border)', color: 'var(--am-text-muted)' }
                    }
                  >
                    Create Account
                  </button>
                </div>

                {authMode === 'login' ? (
                  <>
                    <input
                      type="text"
                      placeholder="Email or 10-digit mobile"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="rounded-2xl px-4 py-3 text-sm border outline-none"
                      style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}
                    />
                    <input
                      type="password"
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="rounded-2xl px-4 py-3 text-sm border outline-none"
                      style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleLogin}
                      className="py-3 rounded-2xl text-sm font-bold am-accent-bg disabled:opacity-50"
                    >
                      {busy ? 'Signing in…' : 'Sign In'}
                    </button>
                  </>
                ) : (
                  <>
                    <input
                      type="text"
                      placeholder="Full Name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="rounded-2xl px-4 py-3 text-sm border outline-none"
                      style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}
                    />
                    <input
                      type="email"
                      placeholder="Email Address"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="rounded-2xl px-4 py-3 text-sm border outline-none"
                      style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}
                    />
                    <input
                      type="tel"
                      placeholder="10-digit Mobile Number"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      className="rounded-2xl px-4 py-3 text-sm border outline-none"
                      style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}
                    />
                    <input
                      type="password"
                      placeholder="Password (min 6 chars)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="rounded-2xl px-4 py-3 text-sm border outline-none"
                      style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleSignup}
                      className="py-3 rounded-2xl text-sm font-bold am-accent-bg disabled:opacity-50"
                    >
                      {busy ? 'Creating…' : 'Create Account'}
                    </button>
                  </>
                )}

                <p className="text-[11px] text-center" style={{ color: 'var(--am-text-muted)' }}>
                  Your Web library, playlists, EQ &amp; themes stay saved locally even without signing in.
                </p>
              </div>
            )
          )}

          {tab === 'plans' && (
            <div className="flex flex-col gap-3">
              {/* Plan Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedPlan(PLAN_PRO_MONTHLY)}
                  className="text-left p-4 rounded-2xl border transition-all"
                  style={{
                    background: selectedPlan === PLAN_PRO_MONTHLY ? 'rgba(var(--am-accent-rgb), 0.14)' : 'var(--am-surface-low)',
                    borderColor: selectedPlan === PLAN_PRO_MONTHLY ? 'var(--am-accent)' : 'var(--am-border)',
                  }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold am-accent-text flex items-center gap-1"><Crown className="w-3.5 h-3.5" /> PRO</span>
                    <span className="text-lg font-extrabold">₹11</span>
                  </div>
                  <div className="text-sm font-bold">30 Days Ad-Free</div>
                  <p className="text-[11px] mt-1" style={{ color: 'var(--am-text-muted)' }}>
                    Removes ads + unlocks @username changes anytime.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedPlan(PLAN_JAM_3H)}
                  className="text-left p-4 rounded-2xl border transition-all"
                  style={{
                    background: selectedPlan === PLAN_JAM_3H ? 'rgba(var(--am-accent-rgb), 0.14)' : 'var(--am-surface-low)',
                    borderColor: selectedPlan === PLAN_JAM_3H ? 'var(--am-accent)' : 'var(--am-border)',
                  }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-cyan-400 flex items-center gap-1"><Radio className="w-3.5 h-3.5" /> JAM PASS</span>
                    <span className="text-lg font-extrabold">₹11</span>
                  </div>
                  <div className="text-sm font-bold">3 Hours Host Pass</div>
                  <p className="text-[11px] mt-1" style={{ color: 'var(--am-text-muted)' }}>
                    Create Jam rooms &amp; send first friend Jam invites.
                  </p>
                </button>
              </div>

              {(subscription.active || subscription.jamPassActive) && (
                <div className="p-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 flex items-center gap-2.5 text-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    {subscription.active && `Pro active (${subscription.daysRemaining}d left). `}
                    {subscription.jamPassActive && 'Jam Pass active.'}
                  </span>
                </div>
              )}

              <div className="p-3 rounded-2xl border text-[11px] flex items-start gap-2" style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)', color: 'var(--am-text-muted)' }}>
                <ShieldCheck className="w-4 h-4 shrink-0 am-accent-text mt-0.5" />
                <span>
                  Direct non-recurring ₹11 UPI pass with unique exact-paise auto-verification (zero UTR entry, zero AutoPay).
                </span>
              </div>

              {subscription.upiUri && qr.modules.length > 0 && (
                <div className="p-4 rounded-2xl border flex flex-col items-center gap-3" style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-accent)' }}>
                  <div className="text-sm font-bold flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 am-accent-text" /> Pay Exact ₹{subscription.amountRupees}
                  </div>
                  <div className="p-3 bg-white rounded-2xl">
                    <svg viewBox={`0 0 ${qr.viewBox} ${qr.viewBox}`} width="180" height="180">
                      {qr.modules.map((m, i) => (
                        <rect key={i} x={m.x} y={m.y} width={m.w} height={m.h} fill="#0f172a" />
                      ))}
                    </svg>
                  </div>
                  <div className="flex gap-2 w-full">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(subscription.upiUri || '');
                        onToast('UPI link copied!');
                      }}
                      className="flex-1 py-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1"
                      style={{ background: 'var(--am-surface-high)', borderColor: 'var(--am-border)' }}
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy UPI
                    </button>
                    <a
                      href={subscription.upiUri}
                      className="flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 am-accent-bg"
                    >
                      Open UPI App
                    </a>
                  </div>
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCheckout}
                  className="flex-1 py-3 rounded-2xl text-sm font-bold am-accent-bg disabled:opacity-50"
                >
                  {busy ? 'Preparing UPI…' : `Get ${selectedPlan === PLAN_JAM_3H ? 'Jam Pass' : 'Pro'} · ₹11`}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRefreshSub}
                  className="px-4 py-3 rounded-2xl border"
                  style={{ background: 'var(--am-surface-high)', borderColor: 'var(--am-border)' }}
                  title="Check Status"
                >
                  <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] flex items-center justify-center gap-1 hover:underline"
                style={{ color: 'var(--am-text-muted)' }}
              >
                Or open AshharMusic Android APK <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
