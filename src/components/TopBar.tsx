import {
  AlertTriangle,
  Check,
  ChevronDown,
  Cloud,
  Redo2,
  Search,
  Settings,
  Undo2,
  User,
} from 'lucide-react';
import type {
  CloudSyncStatus,
  CloudUserProfile,
  SaveStatus,
} from '../types/circuit';

interface TopBarProps {
  circuitName: string;
  saveStatus: SaveStatus;
  saveError?: string;
  canUndo: boolean;
  canRedo: boolean;
  cloudUser: CloudUserProfile | null;
  cloudSyncStatus: CloudSyncStatus;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onOpenCircuits: () => void;
  onOpenSearch: () => void;
  onOpenAccount: () => void;
  onOpenSettings: () => void;
}

export function TopBar({
  circuitName,
  saveStatus,
  saveError,
  canUndo,
  canRedo,
  cloudUser,
  cloudSyncStatus,
  onUndo,
  onRedo,
  onSave,
  onOpenCircuits,
  onOpenSearch,
  onOpenAccount,
  onOpenSettings,
}: TopBarProps) {
  const isError = saveStatus === 'error';

  return (
    <header className="h-12 shrink-0 z-30 bg-[#18181B] border-b border-[#27272A] px-2 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-2">
      {/* Left: Quiet Brand + Primary Active Circuit Switcher */}
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <span className="hidden sm:inline text-[13px] font-semibold tracking-tight text-zinc-400 whitespace-nowrap shrink-0">
          LogiGrid
        </span>
        <span className="hidden sm:inline text-zinc-700 shrink-0 text-sm" aria-hidden="true">
          /
        </span>
        <button
          type="button"
          onClick={onOpenCircuits}
          data-testid="open-circuits-button"
          aria-label={`回路を切り替え・管理: ${circuitName}`}
          className="min-h-[34px] px-2 py-1 rounded-md text-[13px] sm:text-sm font-semibold text-zinc-100 hover:bg-[#232327] flex items-center gap-1.5 min-w-0 transition-colors cursor-pointer"
        >
          <span className="truncate max-w-[165px] sm:max-w-[260px]">
            {circuitName}
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
        </button>
      </div>

      {/* Right: Search & History | Save | Account | Settings */}
      <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          data-testid="open-search-button"
          aria-label="部品を検索"
          title="部品・エリアを検索 (Ctrl+K)"
          className="hidden md:flex h-8 px-2.5 rounded-md bg-[#121215] hover:bg-[#202024] border border-[#27272A] text-xs text-zinc-400 hover:text-zinc-200 items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Search className="w-3.5 h-3.5 text-zinc-500" />
          <span>検索</span>
          <span className="text-[10px] font-mono-tabular text-zinc-600">
            Ctrl+K
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="部品を検索"
          title="部品・エリアを検索"
          className="md:hidden h-8 w-8 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-[#232327] transition-colors cursor-pointer"
        >
          <Search className="w-4 h-4" />
        </button>

        <div className="flex items-center">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="元に戻す"
            title="元に戻す (Ctrl+Z)"
            className="h-8 w-8 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-[#232327] disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="やり直し"
            title="やり直し (Ctrl+Shift+Z)"
            className="h-8 w-8 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-[#232327] disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        <div className="hidden sm:block w-px h-4 bg-[#27272A] mx-1" aria-hidden="true" />

        <button
          type="button"
          onClick={onSave}
          data-testid="save-status-button"
          data-save-status={saveStatus}
          aria-label="保存"
          title={
            saveError ||
            '自動保存有効・クリックで復元ポイントを記録 (Ctrl+S)'
          }
          className={`h-8 px-2.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isError
              ? 'bg-red-500/15 text-red-300 border border-red-500/35 hover:bg-red-500/25'
              : 'text-zinc-300 hover:text-zinc-100 hover:bg-[#232327] border border-transparent hover:border-[#2E2E33]'
          }`}
        >
          {isError ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-red-400" />
          ) : (
            <Check className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
          )}
          <span className="hidden sm:inline">{isError ? '保存注意' : '保存'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenAccount}
          data-testid="account-sync-button"
          aria-label={cloudUser ? 'アカウントと同期設定' : 'ログイン'}
          title={
            cloudUser
              ? `${cloudUser.displayName || cloudUser.email} (${
                  cloudSyncStatus === 'synced'
                    ? '同期済み'
                    : cloudSyncStatus === 'syncing'
                      ? '同期中'
                      : '同期状態を確認'
                })`
              : 'Googleアカウントでログインして同期'
          }
          className={`h-8 px-2.5 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            cloudUser
              ? cloudSyncStatus === 'error'
                ? 'bg-red-500/12 border-red-500/35 text-red-300 hover:bg-red-500/20'
                : 'bg-[#202024] border-[#2E2E33] text-zinc-200 hover:bg-[#27272C]'
              : 'bg-[#202024] border-[#323238] text-zinc-100 hover:bg-[#2A2A30]'
          }`}
        >
          {cloudUser?.photoURL ? (
            <img
              src={cloudUser.photoURL}
              alt=""
              referrerPolicy="no-referrer"
              className="w-4 h-4 rounded-full object-cover shrink-0"
            />
          ) : cloudUser ? (
            <Cloud
              className={`w-3.5 h-3.5 shrink-0 ${
                cloudSyncStatus === 'error'
                  ? 'text-red-400'
                  : cloudSyncStatus === 'syncing'
                    ? 'text-amber-400'
                    : 'text-zinc-300'
              }`}
            />
          ) : (
            <User className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
          )}
          <span className="hidden sm:inline">
            {cloudUser
              ? cloudSyncStatus === 'syncing'
                ? '同期中'
                : cloudSyncStatus === 'error'
                  ? '同期エラー'
                  : '同期済み'
              : 'ログイン'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          data-testid="open-settings-button"
          aria-label="設定"
          title="設定"
          className="h-8 w-8 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-[#232327] transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
