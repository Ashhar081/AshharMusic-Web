import { Bell, CheckCheck, Trash2, X } from 'lucide-react';

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  timestamp: number;
  read: boolean;
}

interface NotificationInboxProps {
  open: boolean;
  items: AppNotification[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onClearAll: () => void;
}

export function NotificationInbox({
  open,
  items,
  onClose,
  onMarkAllRead,
  onClearAll,
}: NotificationInboxProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-start md:justify-end bg-black/65 backdrop-blur-sm p-0 md:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[78vh] rounded-t-[28px] md:rounded-[28px] border flex flex-col overflow-hidden shadow-2xl md:mt-14"
        style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border-strong)' }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--am-border)' }}>
          <div className="flex items-center gap-2 font-bold text-sm">
            <Bell className="w-4 h-4 am-accent-text" /> Notification Inbox
          </div>
          <div className="flex items-center gap-1">
            {items.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="p-2 rounded-full hover:bg-white/10"
                  title="Mark all read"
                >
                  <CheckCheck className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClearAll}
                  className="p-2 rounded-full hover:bg-white/10 text-red-400"
                  title="Clear all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
            <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2">
          {items.length === 0 ? (
            <div className="py-12 text-center text-xs" style={{ color: 'var(--am-text-muted)' }}>
              You&apos;re all caught up — no missed updates.
            </div>
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                className="p-3.5 rounded-2xl border"
                style={{
                  background: n.read ? 'var(--am-surface-low)' : 'rgba(var(--am-accent-rgb), 0.1)',
                  borderColor: n.read ? 'var(--am-border)' : 'rgba(var(--am-accent-rgb), 0.35)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold">{n.title}</span>
                  <span className="text-[10px] tabular-nums" style={{ color: 'var(--am-text-muted)' }}>
                    {new Date(n.timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-[11px] mt-1 leading-relaxed" style={{ color: 'var(--am-text-muted)' }}>
                  {n.body}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
