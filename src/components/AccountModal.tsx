import { useState } from 'react';
import {
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4"
      onClick={onClose}
      data-testid="account-modal"
    >
      <div
        className="w-full max-w-md rounded-2xl panel-glass border border-[#28364C] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E293B]">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-sky-400" />
            <h2 className="text-base font-semibold text-slate-100">
              アカウント同期
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-[#1E293B] transition-colors cursor-pointer"
            aria-label="閉じる"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {authLoading ? (
            <div className="py-8 text-center text-sm text-slate-400">
              アカウント状態を確認中...
            </div>
          ) : !user ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#0D131E] border border-[#1E293B] p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
                  <CloudOff className="w-4 h-4 text-slate-400" />
                  現在はローカル保存のみ有効
                </div>
                <p className="text-xs leading-relaxed text-slate-400">
                  Google アカウントでログインすると、作成したすべての回路とマイICライブラリをクラウドに自動同期し、PC・タブレット・スマートフォン間で引き継げます。
                </p>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400 px-1 font-mono-tabular">
                <span>ローカル回路: {circuitCount}件</span>
                <span>マイIC: {customBlockCount}件</span>
              </div>

              {syncError && (
                <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
                  {syncError}
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handleSignIn}
                data-testid="google-signin-button"
                className="w-full h-11 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                {busy ? 'ログイン処理中...' : 'Google でログインして同期'}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Profile card */}
              <div className="flex items-center gap-3 rounded-xl bg-[#0D131E] border border-[#1E293B] p-3.5">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full border border-[#2C3A52] shrink-0 object-cover"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-sky-300 font-semibold text-sm shrink-0">
                    {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-100 truncate">
                    {user.displayName || 'Google アカウント'}
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    {user.email}
                  </div>
                </div>
              </div>

              {/* Sync summary */}
              <div className="rounded-xl bg-[#0D131E] border border-[#1E293B] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">同期ステータス</span>
                  <span
                    className={`font-medium ${
                      syncStatus === 'synced'
                        ? 'text-emerald-400'
                        : syncStatus === 'syncing'
                          ? 'text-sky-400'
                          : syncStatus === 'error'
                            ? 'text-rose-400'
                            : 'text-slate-400'
                    }`}
                  >
                    {syncStatus === 'synced'
                      ? 'クラウド同期済み'
                      : syncStatus === 'syncing'
                        ? '同期中...'
                        : syncStatus === 'error'
                          ? '同期エラー'
                          : '待機中'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono-tabular">
                  <span className="text-slate-400">最終同期</span>
                  <span className="text-slate-200">{formatSyncTime(lastSyncedAt)}</span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono-tabular">
                  <span className="text-slate-400">同期データ</span>
                  <span className="text-slate-200">
                    回路 {circuitCount}件 · マイIC {customBlockCount}件
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2 text-[11px] text-slate-400 px-1">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  データはアカウント専用の領域に保存され、ローカル環境にも自動でバックアップされます。
                </span>
              </div>

              {syncError && (
                <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
                  {syncError}
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={busy || syncStatus === 'syncing'}
                  onClick={handleSync}
                  className="flex-1 h-10 rounded-xl bg-[#1A2436] hover:bg-[#223047] border border-[#2D3D57] disabled:opacity-50 text-slate-100 font-medium text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      syncStatus === 'syncing' ? 'animate-spin' : ''
                    }`}
                  />
                  今すぐ同期
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSignOut}
                  className="h-10 px-4 rounded-xl bg-transparent hover:bg-rose-500/10 border border-[#2D3D57] hover:border-rose-500/40 text-slate-300 hover:text-rose-300 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  ログアウト
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
