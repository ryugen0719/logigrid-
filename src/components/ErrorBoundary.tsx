import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
      message: error?.message || '予期しないエラーが発生しました',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('LogiGrid ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] w-full bg-[#090C12] text-slate-100 flex items-center justify-center pt-[calc(1.5rem+var(--safe-top))] pb-[calc(1.5rem+var(--safe-bottom))] pl-[calc(1.5rem+var(--safe-left))] pr-[calc(1.5rem+var(--safe-right))]">
          <div className="max-w-md w-full bg-[#111620] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div>
                <h1 className="text-base font-bold text-slate-100">
                  表示エラーが発生しました
                </h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  端末内の回路データは保護されています。再読み込みして復旧してください。
                </p>
              </div>
            </div>
            <p className="text-xs font-mono-tabular text-slate-400 bg-[#090C12] border border-white/8 rounded-xl p-3 break-all max-h-28 overflow-y-auto">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[42px] px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-xs font-semibold text-slate-950 flex items-center justify-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>アプリを再読み込み</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
