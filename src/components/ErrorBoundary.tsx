import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected UI error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Keep lightweight console diagnostic without exposing secrets
    console.error('[AshharMusic ErrorBoundary]', error?.message, info?.componentStack?.slice(0, 300));
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
  };

  private handleResetCache = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#0C0C0E] text-[#F5F7F6]">
        <div className="max-w-md w-full rounded-[28px] p-6 border border-white/10 bg-[#161619] text-center flex flex-col items-center gap-4 shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-red-500/15 text-red-400 flex items-center justify-center">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold">Something went wrong</h1>
            <p className="text-xs text-[#9AA6A0] mt-1.5 leading-relaxed">
              Your playlists &amp; settings are safe. Retry loading or refresh cached app files.
            </p>
          </div>
          <div className="flex gap-2.5 w-full pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 py-2.5 rounded-2xl bg-[#1ED760] text-[#080A09] font-bold text-sm flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" /> Retry
            </button>
            <button
              type="button"
              onClick={this.handleResetCache}
              className="flex-1 py-2.5 rounded-2xl border border-white/15 bg-white/5 text-white font-semibold text-sm flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" /> Refresh App
            </button>
          </div>
        </div>
      </div>
    );
  }
}
