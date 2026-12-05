import {
  AlertCircle,
  CheckCircle2,
  LogOut,
  RefreshCw,
  User,
  X,
} from 'lucide-react';
import type { CloudSyncStatus, CloudUserProfile } from '../types/circuit';

interface AccountModalProps {
  isOpen: boolean;
  user: CloudUserProfile | null;
  authLoading: boolean;
  syncStatus: CloudSyncStatus;
  syncError: string | null;
  lastSyncedAt: number | null;
  circuitCount: number;
  customBlockCount: number;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onClose: () => void;
}

function formatSyncTime(ts: number | null): string {
  if (!ts) return '未同期';
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function AccountModal({
  isOpen,
  user,
  authLoading,
  syncStatus,
  syncError,
  lastSyncedAt,
  circuitCount,
  customBlockCount,
  onSignIn,
  onSignOut,
  onSyncNow,
  onClose,
}: AccountModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--scrim)] flex items-end sm:items-center justify-center pt-[var(--safe-top)] px-0 pb-0 sm:pt-[calc(1rem+var(--safe-top))] sm:pb-[calc(1rem+var(--safe-bottom))] sm:pl-[calc(1rem+var(--safe-left))] sm:pr-[calc(1rem+var(--safe-right))]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      data-testid="account-modal"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[min(88dvh,calc(100dvh-var(--safe-top)-0.75rem))] sm:max-h-[calc(100dvh-2rem-var(--safe-top)-var(--safe-bottom))] pl-[var(--safe-left)] pr-[var(--safe-right)] sm:pl-0 sm:pr-0 surface-floating border border-[var(--border-subtle)] rounded-t-2xl sm:rounded-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0">
          <h2
            id="account-modal-title"
            className="text-[15px] font-semibold text-[var(--text-primary)]"
          >
            {user ? 'アカウントと同期' : 'クラウド同期にログイン'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-5 pb-[calc(1.25rem+var(--safe-bottom))] sm:pb-5 overflow-y-auto space-y-5">
          {!user ? (
            <>
              <div className="space-y-2">
                <p className="text-sm font-medium text-[var(--text-primary)] leading-snug">
                  Google アカウントで、回路データをどの端末からでも開けます。
                </p>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  ログインなしでもこの端末に自動保存されます。ログインすると現在の回路とマイICをクラウドへ引き継ぎ、変更時のみ差分同期します。
                </p>
              </div>

              <button
                type="button"
                data-testid="google-signin-btn"
                disabled={authLoading}
                onClick={onSignIn}
                className="w-full h-11 px-4 rounded-lg bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] disabled:opacity-50 text-[var(--btn-primary-text)] text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                <span>{authLoading ? '確認中...' : 'Google でログイン'}</span>
              </button>

              {syncError && (
                <div className="p-3 rounded-lg bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{syncError}</span>
                </div>
              )}

              <div className="pt-3 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)] flex items-center justify-between font-mono-tabular">
                <span>端末内のデータ</span>
                <span>
                  回路 {circuitCount}件 ・ マイIC {customBlockCount}件
                </span>
              </div>
            </>
          ) : (
            <>
              {/* Clean Profile Header */}
              <div className="flex items-center gap-3.5">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-[var(--surface-elevated)] flex items-center justify-center text-[var(--text-secondary)] shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {user.displayName || 'Google ユーザー'}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">
                    {user.email}
                  </div>
                </div>
              </div>

              {/* Flat Status Summary List */}
              <div className="divide-y divide-[var(--border-divider)] border-y border-[var(--border-subtle)] text-xs">
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[var(--text-secondary)]">同期ステータス</span>
                  <span className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                    {syncStatus === 'syncing' ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 text-[var(--signal-high-text)] animate-spin" />
                        <span>同期中...</span>
                      </>
                    ) : syncStatus === 'error' ? (
                      <>
                        <AlertCircle className="w-3.5 h-3.5 text-[var(--danger-text)]" />
                        <span className="text-[var(--danger-text)]">同期エラー</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        <span>同期済み</span>
                      </>
                    )}
                  </span>
                </div>

                <div className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[var(--text-secondary)]">最終同期</span>
                  <span className="font-mono-tabular text-[var(--text-primary)]">
                    {formatSyncTime(lastSyncedAt)}
                  </span>
                </div>

                <div className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[var(--text-secondary)]">同期中のデータ</span>
                  <span className="font-mono-tabular text-[var(--text-primary)]">
                    回路 {circuitCount}件 ・ マイIC {customBlockCount}件
                  </span>
                </div>
              </div>

              {syncError && (
                <div className="p-3 rounded-lg bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{syncError}</span>
                </div>
              )}

              {/* Clear Action Hierarchy */}
              <div className="space-y-2">
                <button
                  type="button"
                  data-testid="cloud-sync-now-btn"
                  onClick={onSyncNow}
                  disabled={syncStatus === 'syncing'}
                  className="w-full h-10 px-4 rounded-lg bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] disabled:opacity-50 text-[var(--btn-primary-text)] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                  />
                  今すぐ差分を同期
                </button>

                <button
                  type="button"
                  data-testid="google-signout-btn"
                  onClick={onSignOut}
                  className="w-full h-9 px-3 rounded-lg bg-transparent hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  ログアウト（端末内データは保持）
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
