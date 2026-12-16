import React from 'react';
import { ACTIVE_LEVEL_STORAGE_KEY, STORAGE_KEY } from '../engine';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Đã xảy ra lỗi hiển thị không mong muốn.',
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-studio-bg p-6 text-slate-100">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-rose-500/40 bg-studio-panel p-6 shadow-2xl">
          <h1 className="font-display text-xl font-bold text-white">
            CarMatch Studio gặp sự cố hiển thị
          </h1>
          <p className="rounded-lg bg-studio-bg p-3 font-mono text-xs text-rose-300">
            {this.state.message}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
            >
              Tải lại trang
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  window.localStorage.removeItem(ACTIVE_LEVEL_STORAGE_KEY);
                  window.localStorage.removeItem(STORAGE_KEY);
                } catch {
                  // ignore
                }
                window.location.reload();
              }}
              className="rounded-lg border border-rose-400/50 bg-rose-500/15 px-4 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
            >
              Đặt lại dữ liệu lưu cũ &amp; tải lại
            </button>
          </div>
        </div>
      </div>
    );
  }
}
