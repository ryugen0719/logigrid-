import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  CopyPlus,
  Heart,
  Info,
  Loader2,
  Pencil,
  Redo2,
  RotateCcw,
  Search,
  Settings,
  Share2,
  Undo2,
  User,
  X,
} from 'lucide-react';
import WarmTooltip, { WarmTooltipGroup } from '@/components/WarmTooltip';
import type { ChallengeLevel } from '../types/challenge';
import type {
  CloudSyncStatus,
  CloudUserProfile,
  SaveStatus,
  ThemeMode,
} from '../types/circuit';
import { WORLD_THEMES } from '../utils/challengeWorlds';
import { CUSTOM_IC_LIMITS } from '../utils/customBlockValidation';
import { HOME_PATH, isPlainLeftClick } from '../utils/routes';
import { CANVAS_THEMES, ROLE_CATEGORY_META } from '../utils/theme';
import { BrandLogo } from './BrandLogo';

export interface SubCircuitEditingBreadcrumb {
  title: string;
  hasLinkedInstances: boolean;
  linkedInstanceCount: number;
}

interface TopBarProps {
  circuitName: string;
  isReadOnlyTemplate?: boolean;
  challengeContext?: {
    level: ChallengeLevel;
    stageCode?: string;
    title: string;
  } | null;
  sharedContext?: {
    source: 'cloud' | 'url';
    authorName: string;
    likesCount: number;
    forkCount: number;
    isLiked: boolean;
    infoOpen: boolean;
    onToggleInfo: () => void;
    onToggleLike?: () => void;
  } | null;
  subCircuitContext?: SubCircuitEditingBreadcrumb | null;
  isCircuitShared?: boolean;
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
  onOpenShare?: () => void;
  onOpenAccount: () => void;
  onOpenSettings: () => void;
  onToggleTheme?: () => void;
  onForkTemplate?: () => void;
  onResetTemplateRuntime?: () => void;
  onCancelSubCircuitEdit?: () => void;
  onCommitSubCircuitEdit?: (propagateToAll: boolean) => void;
  onRenameSubCircuitTitle?: (title: string) => void;
}

export function TopBar({
  circuitName,
  isReadOnlyTemplate = false,
  challengeContext = null,
  sharedContext = null,
  subCircuitContext = null,
  isCircuitShared = false,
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
  onOpenShare,
  onOpenAccount,
  onOpenSettings,
  onForkTemplate,
  onResetTemplateRuntime,
  onCancelSubCircuitEdit,
  onCommitSubCircuitEdit,
  onRenameSubCircuitTitle,
}: TopBarProps) {
  const isError = saveStatus === 'error';
  const isSaving = saveStatus === 'saving';
  const tip = CANVAS_THEMES[theme].tooltip;

  const [editingSubTitle, setEditingSubTitle] = useState(false);
  const [subTitleDraft, setSubTitleDraft] = useState(subCircuitContext?.title ?? '');
  const subTitleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSubTitleDraft(subCircuitContext?.title ?? '');
    setEditingSubTitle(false);
  }, [subCircuitContext?.title]);

  useEffect(() => {
    if (editingSubTitle) {
      subTitleInputRef.current?.focus();
      subTitleInputRef.current?.select();
    }
  }, [editingSubTitle]);

  const commitSubTitleRename = () => {
    const cleaned = subTitleDraft.trim().slice(0, CUSTOM_IC_LIMITS.MAX_TITLE_LENGTH);
    if (cleaned && onRenameSubCircuitTitle) {
      onRenameSubCircuitTitle(cleaned);
    } else if (subCircuitContext) {
      setSubTitleDraft(subCircuitContext.title);
    }
    setEditingSubTitle(false);
  };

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
      <header
        data-testid="editor-topbar"
        className="min-h-[var(--topbar-height)] shrink-0 z-30 surface-header-glass pt-[var(--safe-top)] pl-[calc(0.5rem+var(--safe-left))] pr-[calc(0.5rem+var(--safe-right))] sm:pl-[calc(1rem+var(--safe-left))] sm:pr-[calc(1rem+var(--safe-right))]"
      >
        <div className="h-12 w-full flex items-center justify-between gap-1.5 sm:gap-2">
        {/* Left: App Brand + Breadcrumb (Project / Sub-Circuit or Challenge) */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          {subCircuitContext ? (
            <>
              <button
                type="button"
                onClick={onCancelSubCircuitEdit}
                data-testid="subcircuit-back-button"
                className="h-8 px-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-recessed)] hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">親回路へ戻る</span>
              </button>

              <span
                className="hidden md:inline text-xs font-medium text-[var(--text-secondary)] truncate max-w-[140px]"
                title={circuitName}
              >
                {circuitName}
              </span>

              <span
                className="hidden md:inline text-[var(--border-strong)] shrink-0 text-sm"
                aria-hidden="true"
              >
                /
              </span>

              <div
                data-testid="subcircuit-breadcrumb-title"
                className="flex items-center gap-1.5 min-w-0"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: ROLE_CATEGORY_META.custom.hex }}
                  aria-hidden="true"
                />
                {editingSubTitle ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitSubTitleRename();
                    }}
                    className="flex items-center gap-1"
                  >
                    <input
                      ref={subTitleInputRef}
                      type="text"
                      data-testid="subcircuit-title-input"
                      value={subTitleDraft}
                      maxLength={CUSTOM_IC_LIMITS.MAX_TITLE_LENGTH}
                      aria-label="カスタムIC名を変更"
                      onChange={(e) => setSubTitleDraft(e.target.value)}
                      onBlur={commitSubTitleRename}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.stopPropagation();
                          setSubTitleDraft(subCircuitContext.title);
                          setEditingSubTitle(false);
                        }
                      }}
                      className="h-7 w-40 sm:w-52 px-2 rounded bg-[var(--surface-recessed)] border border-[var(--brand-primary)] text-xs font-bold text-[var(--text-primary)] focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="名前を確定"
                      onMouseDown={(e) => e.preventDefault()}
                      className="h-7 w-7 rounded flex items-center justify-center text-[var(--success-text)] hover:bg-[var(--surface-hover)] cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="名前変更をキャンセル"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setSubTitleDraft(subCircuitContext.title);
                        setEditingSubTitle(false);
                      }}
                      className="h-7 w-7 rounded flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--surface-hover)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    data-testid="subcircuit-title-edit-btn"
                    onClick={() => {
                      if (onRenameSubCircuitTitle) setEditingSubTitle(true);
                    }}
                    title="クリックしてカスタムIC名を変更"
                    className="group flex items-center gap-1.5 min-w-0 px-1.5 py-1 rounded-md hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                  >
                    <span className="text-[13px] sm:text-sm font-bold text-[var(--text-primary)] truncate max-w-[140px] sm:max-w-[240px]">
                      {subCircuitContext.title}
                    </span>
                    {onRenameSubCircuitTitle && (
                      <Pencil className="w-3 h-3 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] shrink-0" />
                    )}
                  </button>
                )}
                <span className="hidden sm:inline text-[11px] font-medium text-[var(--text-secondary)] shrink-0">
                  （内部編集）
                </span>
              </div>
            </>
          ) : (
            <>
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
                  className="h-8 px-1.5 sm:px-2 rounded-md text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-2 transition-colors shrink-0 cursor-pointer no-underline"
                >
                  <BrandLogo size={24} className="shrink-0" />
                  <span className="hidden sm:inline font-display text-[14.5px] font-bold tracking-tight whitespace-nowrap">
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

              <div className="min-w-0 flex-1 flex items-center gap-1.5">
                {challengeContext ? (
                  <div
                    data-testid="topbar-challenge-title"
                    className="min-h-[34px] max-w-full px-1.5 sm:px-2 py-1 flex items-center gap-2 min-w-0"
                  >
                    {(() => {
                      const worldTheme = WORLD_THEMES[challengeContext.level];
                      const WorldIcon = worldTheme.icon;
                      return (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[var(--surface-recessed)] ring-1 ring-inset ring-[var(--border-divider)] text-[11px] font-mono-tabular font-semibold text-[var(--text-secondary)] shrink-0">
                          <WorldIcon
                            className={`w-3 h-3 shrink-0 ${worldTheme.iconColor}`}
                            strokeWidth={1.75}
                          />
                          <span>
                            {challengeContext.stageCode ?? `Lv.${challengeContext.level}`}
                          </span>
                        </span>
                      );
                    })()}
                    <span className="text-[13px] sm:text-sm font-semibold text-[var(--text-primary)] truncate max-w-[140px] sm:max-w-[280px]">
                      {challengeContext.title}
                    </span>
                  </div>
                ) : sharedContext ? (
                  <div
                    data-testid="topbar-shared-title"
                    className="min-h-[34px] max-w-full px-1.5 sm:px-2 py-1 flex items-center gap-2 min-w-0"
                  >
                    <span className="text-[13px] sm:text-sm font-semibold text-[var(--text-primary)] truncate max-w-[130px] sm:max-w-[240px]">
                      {circuitName}
                    </span>
                    <span className="hidden md:inline text-xs text-[var(--text-secondary)] truncate max-w-[120px]">
                      by {sharedContext.authorName}
                    </span>
                  </div>
                ) : (
                  <>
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
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
          {subCircuitContext ? (
            <>
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={onUndo}
                  disabled={!canUndo}
                  aria-label="元に戻す"
                  className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <Undo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onRedo}
                  disabled={!canRedo}
                  aria-label="やり直し"
                  className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <Redo2 className="w-4 h-4" />
                </button>
              </div>

              <div
                className="w-px h-4 bg-[var(--border-subtle)] mx-0.5"
                aria-hidden="true"
              />

              {subCircuitContext.hasLinkedInstances &&
                subCircuitContext.linkedInstanceCount > 1 && (
                  <button
                    type="button"
                    data-testid="subcircuit-save-single"
                    onClick={() => onCommitSubCircuitEdit?.(false)}
                    className="h-8 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-recessed)] hover:bg-[var(--surface-hover)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap transition-colors cursor-pointer"
                  >
                    この部品のみ更新
                  </button>
                )}

              <button
                type="button"
                data-testid="subcircuit-save-button"
                onClick={() => onCommitSubCircuitEdit?.(true)}
                style={{ backgroundColor: ROLE_CATEGORY_META.custom.hex }}
                className="h-8 px-3 rounded-md text-xs font-semibold text-white hover:brightness-105 flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer"
              >
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {subCircuitContext.hasLinkedInstances &&
                  subCircuitContext.linkedInstanceCount > 1
                    ? `全${subCircuitContext.linkedInstanceCount}箇所とICに反映`
                    : '変更を保存して戻る'}
                </span>
              </button>
            </>
          ) : (
            <>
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

              {isReadOnlyTemplate ? (
                <div className="flex items-center gap-1 shrink-0">
                  {sharedContext && (
                    <>
                      <WarmTooltip
                        content="回路の説明メモと作者情報"
                        side="bottom"
                        size="sm"
                        surfaceColor={tip.surfaceColor}
                        inkColor={tip.inkColor}
                      >
                        <button
                          type="button"
                          data-testid="shared-info-toggle"
                          onClick={sharedContext.onToggleInfo}
                          aria-pressed={sharedContext.infoOpen}
                          aria-label="回路の説明を表示"
                          className={`h-8 px-2 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            sharedContext.infoOpen
                              ? 'bg-[var(--surface-active)] text-[var(--text-primary)]'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                          }`}
                        >
                          <Info className="w-3.5 h-3.5 shrink-0" />
                          <span className="hidden sm:inline">詳細</span>
                        </button>
                      </WarmTooltip>

                      {sharedContext.source === 'cloud' && sharedContext.onToggleLike && (
                        <WarmTooltip
                          content={sharedContext.isLiked ? 'いいねを取り消す' : 'この回路にいいね'}
                          side="bottom"
                          size="sm"
                          surfaceColor={tip.surfaceColor}
                          inkColor={tip.inkColor}
                        >
                          <button
                            type="button"
                            data-testid="shared-like-button"
                            onClick={sharedContext.onToggleLike}
                            aria-pressed={sharedContext.isLiked}
                            aria-label={`いいね (${sharedContext.likesCount})`}
                            className={`h-8 px-2 rounded-md border text-xs font-semibold font-mono-tabular flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              sharedContext.isLiked
                                ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                                : 'border-[var(--border-subtle)] bg-[var(--surface-recessed)] hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <Heart
                              className={`w-3.5 h-3.5 shrink-0 ${
                                sharedContext.isLiked ? 'fill-current' : ''
                              }`}
                            />
                            <span>{sharedContext.likesCount}</span>
                          </button>
                        </WarmTooltip>
                      )}
                    </>
                  )}
                  {onResetTemplateRuntime && (
                    <WarmTooltip
                      content="スイッチと状態を初期値に戻す"
                      side="bottom"
                      size="sm"
                      surfaceColor={tip.surfaceColor}
                      inkColor={tip.inkColor}
                    >
                      <button
                        type="button"
                        data-testid="template-reset-btn"
                        onClick={onResetTemplateRuntime}
                        aria-label="初期状態にリセット"
                        className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </WarmTooltip>
                  )}
                  {onForkTemplate && (
                    <button
                      type="button"
                      data-testid="template-fork-btn"
                      onClick={onForkTemplate}
                      className="h-8 px-2.5 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <CopyPlus className="w-3.5 h-3.5 shrink-0" />
                      <span>複製して編集</span>
                    </button>
                  )}
                </div>
              ) : (
                <>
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

                  {/* Fixed-width Save Status button (never shifts horizontally) */}
                  <WarmTooltip
                    content={
                      saveError ||
                      (isSaving ? '保存処理中...' : 'クリックで復元ポイントを記録')
                    }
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
                      aria-label={
                        isError ? '保存エラー' : isSaving ? '保存中' : '保存済み（手動保存）'
                      }
                      className={`h-8 w-8 sm:w-[84px] rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isError
                          ? 'bg-[var(--danger-bg)] text-[var(--danger-text)] border border-[var(--danger-border)]'
                          : 'text-[var(--text-primary)] hover:bg-[var(--surface-hover)] border border-transparent hover:border-[var(--border-subtle)]'
                      }`}
                    >
                      {isError ? (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[var(--danger-text)]" />
                      ) : isSaving ? (
                        <Loader2 className="w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)] animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5 shrink-0 text-[var(--success-text)]" />
                      )}
                      <span className="hidden sm:inline">
                        {isError ? 'エラー' : isSaving ? '保存中' : '保存済み'}
                      </span>
                    </button>
                  </WarmTooltip>

                  {onOpenShare && !challengeContext && (
                    <WarmTooltip
                      content={isCircuitShared ? '共有リンクを管理・更新' : 'この回路をURLで共有・公開'}
                      side="bottom"
                      size="sm"
                      surfaceColor={tip.surfaceColor}
                      inkColor={tip.inkColor}
                    >
                      <button
                        type="button"
                        onClick={onOpenShare}
                        data-testid="open-share-button"
                        aria-label="回路を共有"
                        className={`h-8 px-2.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isCircuitShared
                            ? 'border border-[var(--brand-primary)]/40 bg-[var(--brand-primary)]/10 text-[var(--brand-primary)] hover:bg-[var(--brand-primary)]/15'
                            : 'bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)]'
                        }`}
                      >
                        <Share2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="hidden sm:inline">
                          {isCircuitShared ? '共有中' : '共有'}
                        </span>
                      </button>
                    </WarmTooltip>
                  )}
                </>
              )}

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
                content="設定（テーマ・表示・データ）"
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
            </>
          )}
        </div>
        </div>
      </header>
    </WarmTooltipGroup>
  );
}
