import { BarChart3, Download, Home, Library, Radio, Search, Settings, Sparkles } from 'lucide-react';
import { ViewId } from '../types';

interface NavProps {
  activeView: ViewId;
  liquidGlass: boolean;
  jamConnected: boolean;
  unreadDms: number;
  onSelectView: (view: ViewId) => void;
  onOpenJam: () => void;
  onOpenWrapped: () => void;
  onOpenInstall: () => void;
  onOpenAccount: () => void;
  userLabel: string;
  isPro: boolean;
}

const PRIMARY_TABS: { id: ViewId; label: string; icon: typeof Home }[] = [
  { id: 'feed', label: 'Feed', icon: Home },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'stats', label: 'Stats', icon: BarChart3 },
];

export function DesktopSideRail({
  activeView,
  jamConnected,
  unreadDms,
  onSelectView,
  onOpenJam,
  onOpenWrapped,
  onOpenInstall,
  onOpenAccount,
  userLabel,
  isPro,
}: NavProps) {
  return (
    <aside
      className="hidden md:flex flex-col w-60 shrink-0 border-r h-full px-3 py-4 gap-5 select-none"
      style={{ background: 'var(--am-surface-lowest)', borderColor: 'var(--am-border)' }}
    >
      <button
        type="button"
        onClick={() => onSelectView('feed')}
        className="flex items-center gap-3 px-2 py-1 text-left group"
      >
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center font-extrabold text-sm tracking-tight shrink-0 shadow-lg"
          style={{ background: 'var(--am-accent)', color: 'var(--am-on-accent)' }}
        >
          AM
        </div>
        <div className="min-w-0">
          <div className="font-bold text-[15px] leading-tight truncate">AshharMusic</div>
          <div className="text-[11px] truncate" style={{ color: 'var(--am-text-muted)' }}>
            Web &amp; Desktop Studio
          </div>
        </div>
      </button>

      <nav className="flex flex-col gap-1">
        {PRIMARY_TABS.map(({ id, label, icon: Icon }) => {
          const active = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectView(id)}
              className="flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-medium transition-all"
              style={{
                background: active ? 'rgba(var(--am-accent-rgb), 0.14)' : 'transparent',
                color: active ? 'var(--am-accent)' : 'var(--am-text-muted)',
              }}
            >
              <Icon className="w-[18px] h-[18px]" />
              <span>{label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onSelectView('settings')}
          className="flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-medium transition-all"
          style={{
            background: activeView === 'settings' ? 'rgba(var(--am-accent-rgb), 0.14)' : 'transparent',
            color: activeView === 'settings' ? 'var(--am-accent)' : 'var(--am-text-muted)',
          }}
        >
          <Settings className="w-[18px] h-[18px]" />
          <span>Settings</span>
        </button>
      </nav>

      <div className="border-t pt-4 flex flex-col gap-2" style={{ borderColor: 'var(--am-border)' }}>
        <button
          type="button"
          onClick={onOpenJam}
          className={`flex items-center justify-between px-3 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
            jamConnected ? 'am-rainbow-btn text-white shadow-lg' : ''
          }`}
          style={
            jamConnected
              ? undefined
              : {
                  background: 'var(--am-surface-high)',
                  color: 'var(--am-text)',
                  border: '1px solid var(--am-border)',
                }
          }
        >
          <span className="flex items-center gap-2.5">
            <Radio className="w-4 h-4" />
            <span>Jam Together</span>
          </span>
          {unreadDms > 0 ? (
            <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-white text-black font-bold">
              {unreadDms}
            </span>
          ) : jamConnected ? (
            <span className="text-[10px] uppercase tracking-wider font-bold">Live</span>
          ) : null}
        </button>

        <button
          type="button"
          onClick={onOpenWrapped}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-sm font-medium border transition-colors hover:opacity-90"
          style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)', color: 'var(--am-text)' }}
        >
          <Sparkles className="w-4 h-4 am-accent-text" />
          <span>Your Wrapped</span>
        </button>

        <button
          type="button"
          onClick={onOpenInstall}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-sm font-medium border transition-colors hover:opacity-90"
          style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)', color: 'var(--am-text-muted)' }}
        >
          <Download className="w-4 h-4" />
          <span>Install App</span>
        </button>
      </div>

      <div className="mt-auto">
        <button
          type="button"
          onClick={onOpenAccount}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl border transition-colors text-left"
          style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border)' }}
        >
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
            style={{ background: 'rgba(var(--am-accent-rgb), 0.18)', color: 'var(--am-accent)' }}
          >
            {userLabel.slice(0, 2).toUpperCase() || 'AM'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold truncate">{userLabel || 'Sign In'}</div>
            <div className="text-[10px] truncate" style={{ color: isPro ? 'var(--am-accent)' : 'var(--am-text-muted)' }}>
              {isPro ? 'AshharMusic Pro' : 'Free · Manage'}
            </div>
          </div>
        </button>
      </div>
    </aside>
  );
}

export function MobileBottomNav({
  activeView,
  liquidGlass,
  onSelectView,
}: Pick<NavProps, 'activeView' | 'liquidGlass' | 'onSelectView'>) {
  return (
    <nav
      className={`md:hidden fixed left-3 right-3 z-30 rounded-[30px] px-2 py-1.5 flex items-center justify-around ${
        liquidGlass ? 'am-glass' : ''
      }`}
      style={{
        bottom: 'calc(var(--safe-bottom) + 10px)',
        ...(liquidGlass
          ? {}
          : {
              background: 'var(--am-surface)',
              border: '1px solid var(--am-border-strong)',
              boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
            }),
      }}
    >
      {PRIMARY_TABS.map(({ id, label, icon: Icon }) => {
        const active = activeView === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelectView(id)}
            className="flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full transition-all active:scale-95"
            style={{
              background: active ? 'rgba(var(--am-accent-rgb), 0.16)' : 'transparent',
              color: active ? 'var(--am-accent)' : 'var(--am-text-muted)',
            }}
          >
            <Icon className="w-[20px] h-[20px]" />
            <span className="text-[10px] font-semibold tracking-tight">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
