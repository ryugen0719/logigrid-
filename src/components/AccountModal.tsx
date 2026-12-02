import { useState } from 'react';
import { LogOut, RefreshCw, X } from 'lucide-react';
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
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onClose: () => void;
}

function formatSyncTime(ts: number | null): string {
  if (!ts) return '未同期';
  try {
    return new Intl.DateTimeFormat('ja-JP', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '同期済み';
  }
}

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.55-5.17 3.55-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.94H1.28v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.3a7.21 7.21 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1c.95-2.83 3.6-4.94 6.72-4.94z"
      />
    </svg>
  );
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
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const handleSignIn = async () => {
    setBusy(true);
    try {
      await onSignIn();
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await onSignOut();
    } finally {
      setBusy(false);
    }
  };

  const handleSync = async () => {
    setBusy(true);
    try {
      await onSyncNow();
    } finally {
      setBusy(false);
    }
  };

  const statusText =
    syncStatus === 'synced'
      ? 'クラウドに同期済み'
      : syncStatus === 'syncing'
        ? '同期しています...'
        : syncStatus === 'error'
          ? '同期エラー'
          : '接続を待機中';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      onClick={onClose}
      data-testid="account-modal"
    >
      <div
        className="w-full sm:max-w-[420px] surface-floating border border-[#27272A] rounded-t-2xl sm:rounded-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#27272A]">
          <h2
            id="account-modal-title"
            className="text-[15px] font-semibold text-zinc-100 tracking-tight"
          >
            {user ? 'アカウントと同期' : 'ログインしてクラウド同期'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-[#232327] transition-colors cursor-pointer"
            aria-label="閉じる"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-5">
          {authLoading ? (
            <div className="py-10 text-center text-xs text-zinc-400">
              アカウント状態を確認しています...
            </div>
          ) : !user ? (
            <div className="space-y-5">
              {/* Tier 1: Clear Purpose & Single Unmistakable Action */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-zinc-100">
                    別の端末でも、回路をそのまま引き継ぐ
                  </p>
                  <p className="text-xs leading-relaxed text-zinc-400">
                    Google アカウントでログインすると、作成した回路とマイICを自動でクラウドに保存し、PC・タブレット・スマホ間で共有できます。
                  </p>
                </div>

                {syncError && (
                  <div className="rounded-md bg-red-500/12 border border-red-500/30 px-3 py-2 text-xs text-red-300">
                    {syncError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSignIn}
                  data-testid="google-signin-button"
                  className="w-full h-11 rounded-lg bg-[#F4F4F5] hover:bg-white disabled:opacity-50 text-zinc-950 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                >
                  <GoogleMark />
                  <span>{busy ? 'ログイン処理中...' : 'Google でログイン'}</span>
                </button>
              </div>

              {/* Tier 2: Reassurance Details (Unboxed Hairline List) */}
              <div className="pt-4 border-t border-[#27272A] space-y-3">
                <div className="flex items-baseline justify-between gap-4 text-xs">
                  <span className="text-zinc-400 shrink-0">引き継ぐデータ</span>
                  <span className="text-zinc-200 font-mono-tabular text-right">
                    回路 {circuitCount}件 · マイIC {customBlockCount}件
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-zinc-400">
                  現在の端末内データはログイン後に自動でクラウドへ同期されます。オフラインでも動作し、端末バックアップも維持されます。
                </p>
              </div>

              {/* Tier 3: Quiet Opt-out Note */}
              <p className="pt-3 border-t border-[#232327] text-[11px] text-zinc-500">
                ログインせずに、この端末内だけで使い続けることもできます。
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Tier 1: Account Identity */}
              <div className="flex items-center gap-3.5">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full border border-[#323238] shrink-0 object-cover"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-[#27272A] border border-[#3F3F46] flex items-center justify-center text-zinc-100 font-semibold text-sm shrink-0">
                    {(user.displayName || user.email || 'U')
                      .slice(0, 1)
                      .toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-zinc-100 truncate">
                    {user.displayName || 'Google アカウント'}
                  </div>
                  <div className="text-xs text-zinc-400 truncate mt-0.5">
                    {user.email}
                  </div>
                </div>
              </div>

              {/* Tier 2: Flat Definition List (Zero Nested Boxes) */}
              <div className="divide-y divide-[#232327] border-y border-[#27272A]">
                <div className="py-2.5 flex items-center justify-between text-xs">
                  <span className="text-zinc-400">同期状態</span>
                  <span
                    className={`font-medium ${
                      syncStatus === 'synced'
                        ? 'text-zinc-100'
                        : syncStatus === 'syncing'
                          ? 'text-amber-400'
                          : syncStatus === 'error'
                            ? 'text-red-400'
                            : 'text-zinc-400'
                    }`}
                  >
                    {statusText}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between text-xs">
                  <span className="text-zinc-400">最終同期</span>
                  <span className="text-zinc-200 font-mono-tabular">
                    {formatSyncTime(lastSyncedAt)}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between text-xs">
                  <span className="text-zinc-400">同期データ</span>
                  <span className="text-zinc-200 font-mono-tabular">
                    回路 {circuitCount}件 · マイIC {customBlockCount}件
                  </span>
                </div>
              </div>

              {syncError && (
                <div className="rounded-md bg-red-500/12 border border-red-500/30 px-3 py-2 text-xs text-red-300">
                  {syncError}
                </div>
              )}

              {/* Tier 3: Separated Actions */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={busy || syncStatus === 'syncing'}
                  onClick={handleSync}
                  className="flex-1 h-9 rounded-md bg-[#27272A] hover:bg-[#323238] border border-[#3F3F46] disabled:opacity-50 text-zinc-100 font-medium text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      syncStatus === 'syncing' ? 'animate-spin' : ''
                    }`}
                  />
                  <span>今すぐ同期</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSignOut}
                  className="h-9 px-3.5 rounded-md bg-transparent hover:bg-red-500/10 border border-[#2E2E33] hover:border-red-500/35 text-zinc-400 hover:text-red-300 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>ログアウト</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
