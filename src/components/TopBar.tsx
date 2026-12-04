import {
  AlertTriangle,
  Check,
  ChevronDown,
  Home,
  Moon,
  Redo2,
  Search,
  Settings,
  Sun,
  Undo2,
  User,
} from 'lucide-react';
import WarmTooltip, { WarmTooltipGroup } from '@/components/WarmTooltip';
import type {
  CloudSyncStatus,
  CloudUserProfile,
  SaveStatus,
  ThemeMode,
} from '../types/circuit';
import { HOME_PATH, isPlainLeftClick } from '../utils/routes';
import { CANVAS_THEMES } from '../utils/theme';

interface TopBarProps {
  circuitName: string;
  challengeContext?: {
    level: number;
    title: string;
  } | null;
  saveStatus: SaveStatus;
  saveError?: string;
  canUndo: boolean;
  canRedo: boolean;
  cloudUser: CloudUserProfile | null;
  cloudSyncStatus: CloudSyncStatus;
  theme: ThemeMode;
  onGoHome: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onOpenCircuits: () => void;
  onOpenSearch: () => void;
  onOpenAccount: () => void;
  onOpenSettings: () => void;
  onToggleTheme: () => void;
}

export function TopBar({
  circuitName,
  challengeContext = null,
  saveStatus,
  saveError,
  canUndo,
  canRedo,
  cloudUser,
  cloudSyncStatus,
  theme,
  onGoHome,
  onUndo,
  onRedo,
  onSave,
  onOpenCircuits,
  onOpenSearch,
  onOpenAccount,
  onOpenSettings,
  onToggleTheme,
}: TopBarProps) {
  const isError = saveStatus === 'error';
  const tip = CANVAS_THEMES[theme].tooltip;

  const accountTooltip = cloudUser
    ? `${cloudUser.displayName || cloudUser.email} (${
        cloudSyncStatus === 'synced'
          ? '同期済み'
          : cloudSyncStatus === 'syncing'
            ? '同期中'
            : '同期エラー'
      })`
    : 'Googleアカウントでログインして同期';

  const syncLabel =
    cloudSyncStatus === 'syncing'
      ? '同期中'
      : cloudSyncStatus === 'error'
        ? 'エラー'
        : '同期済み';

  const syncDotClass =
    cloudSyncStatus === 'syncing'
      ? 'bg-amber-500'
      : cloudSyncStatus === 'error'
        ? 'bg-red-500'
        : 'bg-emerald-500';

  const userInitial = (
    cloudUser?.displayName?.trim() ||
    cloudUser?.email?.trim() ||
    'U'
  )
    .charAt(0)
    .toUpperCase();

  return (
    <WarmTooltipGroup delay={240} warmWindow={400} travel={220} lean={3}>
      <header className="h-12 shrink-0 z-30 bg-[var(--surface-panel)] border-b border-[var(--border-subtle)] px-2 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-2">
        {/* Left: Home button + Active Circuit Switcher */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <WarmTooltip
            content="ホーム（回路一覧）に戻る"
            side="bottom"
            size="sm"
            surfaceColor={tip.surfaceColor}
            inkColor={tip.inkColor}
          >
            <a
              href={HOME_PATH}
              onClick={(e) => {
                if (!isPlainLeftClick(e)) return;
                e.preventDefault();
                onGoHome();
              }}
              data-testid="go-home-button"
              aria-label="ホームに戻る"
              className="h-8 px-2 rounded-md text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-2 transition-colors shrink-0 cursor-pointer no-underline"
            >
              <Home className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
              <span className="hidden sm:inline text-[13.5px] font-bold tracking-tight whitespace-nowrap">
                LogiGrid
              </span>
            </a>
          </WarmTooltip>

          <span
            className="hidden sm:inline text-[var(--border-strong)] shrink-0 text-sm"
            aria-hidden="true"
          >
            /
          </span>

          <div className="min-w-0 flex-1 flex items-center">
            {challengeContext ? (
              <div
                data-testid="topbar-challenge-title"
                className="min-h-[34px] max-w-full px-1.5 sm:px-2 py-1 flex items-center gap-1.5 min-w-0"
              >
                <span className="text-[11px] font-mono-tabular font-semibold text-[var(--signal-high-text)] shrink-0">
                  Lv.{challengeContext.level}
                </span>
                <span className="text-[13px] sm:text-sm font-semibold text-[var(--text-primary)] truncate max-w-[140px] sm:max-w-[280px]">
                  {challengeContext.title}
                </span>
              </div>
            ) : (
              <WarmTooltip
                content="回路を切り替え・管理"
                side="bottom"
                size="sm"
                surfaceColor={tip.surfaceColor}
                inkColor={tip.inkColor}
                className="min-w-0 max-w-full"
              >
                <button
                  type="button"
                  onClick={onOpenCircuits}
                  data-testid="open-circuits-button"
                  aria-label={`回路を切り替え・管理: ${circuitName}`}
                  className="min-h-[34px] max-w-full px-1.5 sm:px-2 py-1 rounded-md text-[13px] sm:text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-1 min-w-0 transition-colors cursor-pointer"
                >
                  <span className="truncate max-w-[116px] sm:max-w-[240px]">
                    {circuitName}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                </button>
              </WarmTooltip>
            )}
          </div>
        </div>

        {/* Right: Search & History | Save | Fixed-width Sync Status | Settings | Clean Circular Avatar */}
        <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
          <div className="hidden md:flex items-center">
            <WarmTooltip
              content="部品・エリアを検索"
              shortcut="Ctrl+K"
              side="bottom"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
            >
              <button
                type="button"
                onClick={onOpenSearch}
                data-testid="open-search-button"
                aria-label="部品を検索"
                className="flex h-8 px-2.5 rounded-md bg-[var(--surface-recessed)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>検索</span>
                <span className="text-[10px] font-mono-tabular text-[var(--text-muted)]">
                  Ctrl+K
                </span>
              </button>
            </WarmTooltip>
          </div>

          <div className="flex md:hidden items-center">
            <WarmTooltip
              content="部品・エリアを検索"
              side="bottom"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
            >
              <button
                type="button"
                onClick={onOpenSearch}
                aria-label="部品を検索"
                className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </WarmTooltip>
          </div>

          <div className="flex items-center">
            <WarmTooltip
              content="元に戻す"
              shortcut="Ctrl+Z"
              side="bottom"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
              disabled={!canUndo}
            >
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                aria-label="元に戻す"
                className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
            </WarmTooltip>
            <WarmTooltip
              content="やり直し"
              shortcut="Ctrl+Shift+Z"
              side="bottom"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
              disabled={!canRedo}
            >
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                aria-label="やり直し"
                className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </WarmTooltip>
          </div>

          <div
            className="hidden sm:block w-px h-4 bg-[var(--border-subtle)] mx-0.5"
            aria-hidden="true"
          />

          {/* Fixed-width Save action (never shifts horizontally) */}
          <WarmTooltip
            content={saveError || '復元ポイントを記録'}
            shortcut="Ctrl+S"
            side="bottom"
            size="sm"
            surfaceColor={tip.surfaceColor}
            inkColor={tip.inkColor}
          >
            <button
              type="button"
              onClick={onSave}
              data-testid="save-status-button"
              data-save-status={saveStatus}
              aria-label="保存"
              className={`h-8 w-8 sm:w-[66px] rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isError
                  ? 'bg-[var(--danger-bg)] text-[var(--danger-text)] border border-[var(--danger-border)]'
                  : 'text-[var(--text-primary)] hover:bg-[var(--surface-hover)] border border-transparent hover:border-[var(--border-subtle)]'
              }`}
            >
              {isError ? (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[var(--danger-text)]" />
              ) : (
                <Check className="w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)]" />
              )}
              <span className="hidden sm:inline">{isError ? '注意' : '保存'}</span>
            </button>
          </WarmTooltip>

          {/* Fixed-width Cloud Sync Status slot (prevents any horizontal layout shift between 同期中 / 同期済み / エラー) */}
          {cloudUser && (
            <button
              type="button"
              onClick={onOpenAccount}
              data-testid="sync-status-indicator"
              aria-label={`クラウド同期状態: ${syncLabel}`}
              className="hidden sm:flex h-8 w-[74px] rounded-md items-center justify-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${syncDotClass}`}
                aria-hidden="true"
              />
              <span className="w-[46px] text-left truncate">{syncLabel}</span>
            </button>
          )}

          <WarmTooltip
            content={theme === 'dark' ? 'ライトモードに切替' : 'ダークモードに切替'}
            side="bottom"
            size="sm"
            surfaceColor={tip.surfaceColor}
            inkColor={tip.inkColor}
          >
            <button
              type="button"
              onClick={onToggleTheme}
              data-testid="editor-theme-toggle"
              aria-label={theme === 'dark' ? 'ライトモードに切り替え' : 'ダークモードに切り替え'}
              className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </WarmTooltip>

          <WarmTooltip
            content="表示・キャンバス設定"
            side="bottom"
            size="sm"
            surfaceColor={tip.surfaceColor}
            inkColor={tip.inkColor}
          >
            <button
              type="button"
              onClick={onOpenSettings}
              data-testid="open-settings-button"
              aria-label="設定"
              className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors shrink-0 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          </WarmTooltip>

          {/* Standalone Clean Circular Profile Icon (zero outer box/frame/container) */}
          <WarmTooltip
            content={accountTooltip}
            side="bottom"
            size="sm"
            surfaceColor={tip.surfaceColor}
            inkColor={tip.inkColor}
          >
            <button
              type="button"
              onClick={onOpenAccount}
              data-testid="account-sync-button"
              aria-label={cloudUser ? 'アカウントと同期設定' : 'ログイン'}
              className="w-8 h-8 rounded-full p-0 border-0 bg-transparent overflow-hidden flex items-center justify-center shrink-0 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-secondary)] cursor-pointer"
            >
              {cloudUser?.photoURL ? (
                <img
                  src={cloudUser.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover block"
                />
              ) : cloudUser ? (
                <span className="w-8 h-8 rounded-full bg-[var(--surface-active)] text-[var(--text-primary)] text-xs font-semibold flex items-center justify-center">
                  {userInitial}
                </span>
              ) : (
                <span className="w-8 h-8 rounded-full bg-[var(--surface-elevated)] text-[var(--text-secondary)] flex items-center justify-center">
                  <User className="w-4 h-4" />
                </span>
              )}
            </button>
          </WarmTooltip>
        </div>
      </header>
    </WarmTooltipGroup>
  );
}
