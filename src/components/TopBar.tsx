import {
  AlertTriangle,
  Check,
  FolderOpen,
  Redo2,
  Settings,
  Undo2,
} from 'lucide-react';
import type { SaveStatus } from '../types/circuit';

interface TopBarProps {
  circuitName: string;
  saveStatus: SaveStatus;
  saveError?: string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onOpenCircuits: () => void;
  onOpenSettings: () => void;
}

export function TopBar({
  circuitName,
  saveStatus,
  saveError,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSave,
  onOpenCircuits,
  onOpenSettings,
}: TopBarProps) {
  const isError = saveStatus === 'error';
  const buttonStyle = isError
    ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40 hover:bg-rose-500/30'
    : 'bg-white/6 text-slate-200 hover:bg-white/12 border border-white/10';

  const saveLabel = isError ? '保存注意' : '保存済み';

  return (
    <header className="h-12 shrink-0 z-30 bg-[#131822]/95 backdrop-blur-md border-b border-white/10 px-2.5 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-6">
      {/* Left: Brand + Active Circuit Selector */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
        <span className="text-[15px] font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
          LogiGrid
        </span>
        <span className="text-slate-600 shrink-0" aria-hidden="true">
          /
        </span>
        <button
          type="button"
          onClick={onOpenCircuits}
          aria-label={`回路ファイルを開く: ${circuitName}`}
          className="min-h-[36px] px-1.5 sm:px-2 py-1 rounded-lg text-xs sm:text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5 flex items-center gap-1.5 min-w-0 transition-colors"
        >
          <FolderOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="truncate max-w-[110px] sm:max-w-[220px]">
            {circuitName}
          </span>
        </button>
      </div>

      {/* Right: Undo / Redo / Save / Settings */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="元に戻す"
          title="元に戻す (Ctrl+Z)"
          className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none transition-colors"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="やり直し"
          title="やり直し (Ctrl+Shift+Z)"
          className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none transition-colors"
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
          className={`min-h-[36px] px-2.5 sm:px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${buttonStyle}`}
        >
          {isError ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-300" />
          ) : (
            <Check className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
          )}
          <span>{saveLabel}</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="設定"
          title="設定"
          className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/5 transition-colors"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
