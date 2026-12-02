import {
  AlertTriangle,
  Check,
  Cloud,
  CloudOff,
  FolderOpen,
  Redo2,
  Search,
  Settings,
  Undo2,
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
  const saveButtonStyle = isError
    ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40 hover:bg-rose-500/30'
    : 'bg-[#161E2E] text-slate-200 hover:bg-[#1E293E] border border-[#26344B]';

  const saveLabel = isError ? '保存注意' : '保存';

  return (
    <header className="h-12 shrink-0 z-30 bg-[#0E131E] border-b border-[#1E293B] px-2.5 sm:px-4 flex items-center justify-between gap-2">
      {/* Left: Brand + Active Circuit Picker */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className="w-2.5 h-2.5 rounded-[3px] bg-gradient-to-br from-sky-400 to-emerald-400 shrink-0"
            aria-hidden="true"
          />
          <span className="text-[15px] font-bold tracking-tight text-slate-100 whitespace-nowrap">
            LogiGrid
          </span>
        </div>
        <span className="text-slate-700 shrink-0" aria-hidden="true">
          /
        </span>
        <button
          type="button"
          onClick={onOpenCircuits}
          data-testid="open-circuits-button"
          aria-label={`回路ファイルを開く: ${circuitName}`}
          className="min-h-[36px] px-2 py-1 rounded-lg text-xs sm:text-sm font-medium text-slate-200 hover:text-white hover:bg-[#192233] flex items-center gap-1.5 min-w-0 transition-colors cursor-pointer"
        >
          <FolderOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span className="truncate max-w-[110px] sm:max-w-[240px]">
            {circuitName}
          </span>
        </button>
      </div>

      {/* Right: Search, Undo/Redo, Save, Cloud Account, Settings */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          data-testid="open-search-button"
          aria-label="部品を検索"
          title="部品・エリアを検索 (Ctrl+K)"
          className="hidden md:flex min-h-[34px] px-2.5 rounded-lg bg-[#141B29] hover:bg-[#1C2538] border border-[#243247] text-xs text-slate-400 hover:text-slate-200 items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <span>検索</span>
          <span className="text-[10px] font-mono-tabular text-slate-500">
            Ctrl+K
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="部品を検索"
          title="部品・エリアを検索"
          className="md:hidden min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
        >
          <Search className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="元に戻す"
          title="元に戻す (Ctrl+Z)"
          className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="やり直し"
          title="やり直し (Ctrl+Shift+Z)"
          className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onSave}
          data-testid="save-status-button"
          data-save-status={saveStatus}
          aria-label="保存"
          title={
            saveError ||
            '自動保存有効・タップで復元ポイントを記録 (Ctrl+S)'
          }
          className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${saveButtonStyle}`}
        >
          {isError ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-300" />
          ) : (
            <Check className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
          )}
          <span className="hidden sm:inline">{saveLabel}</span>
        </button>

        <button
          type="button"
          onClick={onOpenAccount}
          data-testid="account-sync-button"
          aria-label={cloudUser ? 'アカウント同期設定' : 'アカウントにログイン'}
          title={
            cloudUser
              ? `${cloudUser.displayName || cloudUser.email} (${
                  cloudSyncStatus === 'synced'
                    ? '同期済み'
                    : cloudSyncStatus === 'syncing'
                      ? '同期中'
                      : '同期確認'
                })`
              : 'Googleアカウントでクラウド同期'
          }
          className={`min-h-[34px] px-2 sm:px-2.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            cloudUser
              ? cloudSyncStatus === 'error'
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-200 hover:bg-rose-500/25'
                : 'bg-[#132234] border-sky-500/35 text-sky-200 hover:bg-[#192E46]'
              : 'bg-[#141B29] border-[#243247] text-slate-300 hover:text-white hover:bg-[#1C2538]'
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
                cloudSyncStatus === 'synced' ? 'text-emerald-400' : 'text-sky-400'
              }`}
            />
          ) : (
            <CloudOff className="w-3.5 h-3.5 shrink-0 text-slate-400" />
          )}
          <span className="hidden sm:inline">
            {cloudUser
              ? cloudSyncStatus === 'syncing'
                ? '同期中'
                : '同期済み'
              : '同期'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          data-testid="open-settings-button"
          aria-label="設定"
          title="設定"
          className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
