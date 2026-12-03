import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  CopyPlus,
  Info,
  Moon,
  Pencil,
  Plus,
  Search,
  Settings,
  Star,
  Sun,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import TechText from '@/components/TechText';
import WarmTooltip, { WarmTooltipGroup } from '@/components/WarmTooltip';
import type { ChallengeProgressMap } from '../types/challenge';
import type {
  CircuitDocument,
  CloudSyncStatus,
  CloudUserProfile,
  ThemeMode,
} from '../types/circuit';
import {
  getCircuitPath,
  HOME_PATH,
  isPlainLeftClick,
  NEW_CIRCUIT_PATH,
} from '../utils/routes';
import { sortCircuitsByRecency } from '../utils/storage';
import { CANVAS_THEMES } from '../utils/theme';
import { CircuitThumbnail } from './CircuitThumbnail';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { HomeChallengesSection } from './HomeChallengesSection';

let hasPlayedHeroIntro = false;

interface HomeScreenProps {
  circuits: CircuitDocument[];
  activeCircuitId: string;
  openedAtMap: Record<string, number>;
  mainCircuitId: string | null;
  cloudUser: CloudUserProfile | null;
  cloudSyncStatus: CloudSyncStatus;
  theme: ThemeMode;
  recentlyDuplicatedId?: string | null;
  animateEnter?: boolean;
  challengeProgress: ChallengeProgressMap;
  onToggleTheme: () => void;
  onOpenCircuit: (id: string) => void;
  onOpenChallenge: (challengeId: string) => void;
  onCreateNew: () => void;
  onRenameCircuit: (id: string, name: string) => void;
  onDuplicateCircuit: (id: string) => void;
  onDeleteCircuit: (id: string) => void;
  onSetMainCircuit: (id: string | null) => void;
  onImportJson: (jsonText: string) => { ok: boolean; error?: string; count?: number };
  onOpenAccount: () => void;
  onOpenSettings: () => void;
}

function isSampleCircuit(id: string): boolean {
  return id.startsWith('sample_');
}

function formatDateCompact(ts: number): string {
  const d = new Date(ts);
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${m}/${day} ${hh}:${mm}`;
}

export function HomeScreen({
  circuits,
  activeCircuitId,
  openedAtMap,
  mainCircuitId,
  cloudUser,
  cloudSyncStatus,
  theme,
  recentlyDuplicatedId,
  animateEnter = false,
  challengeProgress,
  onToggleTheme,
  onOpenCircuit,
  onOpenChallenge,
  onCreateNew,
  onRenameCircuit,
  onDuplicateCircuit,
  onDeleteCircuit,
  onSetMainCircuit,
  onImportJson,
  onOpenAccount,
  onOpenSettings,
}: HomeScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingDeleteDoc, setPendingDeleteDoc] = useState<CircuitDocument | null>(null);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const [launchingTarget, setLaunchingTarget] = useState<string | null>(null);
  const [launchOrigin, setLaunchOrigin] = useState<string>('50% 50%');
  const deleteTimersRef = useRef<Map<string, number>>(new Map());
  const launchTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const aboutSectionRef = useRef<HTMLElement>(null);
  const [isCompactViewport, setIsCompactViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 560 : false,
  );
  const [isSamplesCollapsed, setIsSamplesCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('logigrid.home.samplesCollapsed') === '1';
    } catch {
      return false;
    }
  });
  const [heroIntroMode] = useState<'metrics' | 'none'>(() =>
    hasPlayedHeroIntro ? 'none' : 'metrics',
  );

  const toggleSamplesCollapsed = () => {
    setIsSamplesCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('logigrid.home.samplesCollapsed', next ? '1' : '0');
      } catch {
        // Ignore storage quota / privacy mode errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (hasPlayedHeroIntro) return;
    const timer = window.setTimeout(() => {
      hasPlayedHeroIntro = true;
    }, 350);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 559px)');
    const update = () => setIsCompactViewport(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const timers = deleteTimersRef.current;
    return () => {
      for (const timerId of timers.values()) {
        window.clearTimeout(timerId);
      }
      timers.clear();
      if (launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
        launchTimerRef.current = null;
      }
    };
  }, []);

  const triggerLaunch = (
    targetKey: string,
    action: () => void,
    originEl?: HTMLElement | null,
    originPoint?: { x: number; y: number },
  ) => {
    if (launchingTarget !== null) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      action();
      return;
    }
    if (originEl && typeof window !== 'undefined') {
      const rect = originEl.getBoundingClientRect();
      const ox = Math.round(((rect.left + rect.width / 2) / Math.max(1, window.innerWidth)) * 100);
      const oy = Math.round(((rect.top + rect.height / 2) / Math.max(1, window.innerHeight)) * 100);
      setLaunchOrigin(`${Math.min(85, Math.max(15, ox))}% ${Math.min(85, Math.max(15, oy))}%`);
    } else if (originPoint && typeof window !== 'undefined') {
      const ox = Math.round((originPoint.x / Math.max(1, window.innerWidth)) * 100);
      const oy = Math.round((originPoint.y / Math.max(1, window.innerHeight)) * 100);
      setLaunchOrigin(`${Math.min(85, Math.max(15, ox))}% ${Math.min(85, Math.max(15, oy))}%`);
    } else {
      setLaunchOrigin('50% 50%');
    }
    setLaunchingTarget(targetKey);
    launchTimerRef.current = window.setTimeout(() => {
      launchTimerRef.current = null;
      action();
    }, 165);
  };

  const handleConfirmDelete = () => {
    if (!pendingDeleteDoc) return;
    const targetId = pendingDeleteDoc.id;
    setPendingDeleteDoc(null);
    setDeletingIds((prev) => {
      const next = new Set(prev);
      next.add(targetId);
      return next;
    });
    const timerId = window.setTimeout(() => {
      deleteTimersRef.current.delete(targetId);
      onDeleteCircuit(targetId);
      setDeletingIds((prev) => {
        if (!prev.has(targetId)) return prev;
        const next = new Set(prev);
        next.delete(targetId);
        return next;
      });
    }, 230);
    deleteTimersRef.current.set(targetId, timerId);
  };

  const palette = CANVAS_THEMES[theme];
  const tip = palette.tooltip;

  const sortedCircuits = useMemo(
    () => sortCircuitsByRecency(circuits, activeCircuitId, openedAtMap),
    [circuits, activeCircuitId, openedAtMap],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredCircuits = useMemo(() => {
    if (!normalizedQuery) return sortedCircuits;
    return sortedCircuits.filter((c) =>
      c.name.toLowerCase().includes(normalizedQuery),
    );
  }, [sortedCircuits, normalizedQuery]);

  const userCircuits = useMemo(
    () => filteredCircuits.filter((c) => !isSampleCircuit(c.id)),
    [filteredCircuits],
  );
  const sampleCircuits = useMemo(
    () => filteredCircuits.filter((c) => isSampleCircuit(c.id)),
    [filteredCircuits],
  );

  // Move main circuit to the front of user circuits if present
  const orderedUserCircuits = useMemo(() => {
    if (!mainCircuitId) return userCircuits;
    const main = userCircuits.find((c) => c.id === mainCircuitId);
    if (!main) return userCircuits;
    return [main, ...userCircuits.filter((c) => c.id !== mainCircuitId)];
  }, [userCircuits, mainCircuitId]);

  const startRename = (doc: CircuitDocument) => {
    setEditingId(doc.id);
    setEditingName(doc.name);
  };

  const commitRename = () => {
    if (!editingId) return;
    const trimmed = editingName.trim();
    if (trimmed) {
      onRenameCircuit(editingId, trimmed);
    }
    setEditingId(null);
    setEditingName('');
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!editingId) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-home-interactive="true"]')) return;
    commitRename();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportJson(text);
      if (!res.ok) {
        setImportError(res.error ?? 'JSONの読み込みに失敗しました');
      } else {
        setImportError(null);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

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

  const renderNewCircuitCard = () => {
    const isLaunching = launchingTarget === '__new__';
    return (
      <a
        key="__create_new__"
        href={NEW_CIRCUIT_PATH}
        data-home-interactive="true"
        data-testid="home-create-circuit-btn"
        aria-label="新しい回路を作成"
        onClick={(e) => {
          if (!isPlainLeftClick(e)) return;
          e.preventDefault();
          triggerLaunch('__new__', onCreateNew, e.currentTarget);
        }}
        className={`group surface-card rounded-xl border border-[var(--signal-high-border)] hover:border-[var(--signal-high)] overflow-hidden transition-all duration-200 cursor-pointer flex flex-col no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal-high)] ${
          isLaunching ? 'animate-card-launch' : ''
        }`}
      >
        {/* Clean minimal preview zone with subtle focal (+) emblem */}
        <div
          className="relative h-32 w-full border-b border-[var(--border-divider)] overflow-hidden flex items-center justify-center"
          style={{
            backgroundColor: palette.canvasBg,
            backgroundImage: `radial-gradient(ellipse 68% 76% at 50% 50%, var(--signal-high-bg) 0%, transparent 74%), radial-gradient(circle, ${palette.gridDot} 0.9px, transparent 0.9px)`,
            backgroundSize: '100% 100%, 18px 18px',
          }}
        >
          <div className="w-11 h-11 rounded-xl bg-[var(--surface-panel)] border border-[var(--signal-high-border)] group-hover:border-[var(--signal-high)] group-hover:-translate-y-0.5 flex items-center justify-center transition-all duration-200 shadow-xs">
            <Plus
              strokeWidth={2}
              className="w-5 h-5 text-[var(--signal-high-text)] transition-transform duration-200 group-hover:scale-105"
            />
          </div>
        </div>

        {/* Matching metadata footer */}
        <div className="p-3 flex flex-col gap-2">
          <div className="flex items-start justify-between gap-2 min-h-[26px]">
            <h3 className="text-[13px] font-semibold text-[var(--text-primary)] truncate leading-snug pt-0.5">
              新しい回路を作成
            </h3>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono-tabular text-[var(--text-secondary)] truncate">
              空のキャンバスから始める
            </span>
            <span
              className="h-7 w-7 rounded-md bg-[var(--signal-high-bg)] border border-[var(--signal-high-border)] group-hover:border-[var(--signal-high)] flex items-center justify-center text-[var(--signal-high-text)] transition-colors shrink-0"
              aria-hidden="true"
            >
              <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>
        </div>
      </a>
    );
  };

  const renderCircuitCard = (doc: CircuitDocument, isSample: boolean) => {
    const isMain = doc.id === mainCircuitId;
    const isEditing = editingId === doc.id;
    const isDuplicated = doc.id === recentlyDuplicatedId;
    const isDeleting = deletingIds.has(doc.id);
    const isLaunching = launchingTarget === doc.id;
    const canDelete = !isSample && circuits.length > 1;
    const circuitHref = getCircuitPath(doc.id);

    return (
      <article
        key={doc.id}
        data-home-interactive="true"
        data-testid={`home-circuit-card-${doc.id}`}
        className={`group relative surface-card rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] overflow-hidden transition-colors flex flex-col ${
          isDuplicated ? 'animate-card-duplicate' : ''
        } ${isDeleting ? 'animate-card-delete' : ''} ${
          isLaunching ? 'animate-card-launch' : ''
        }`}
      >
        {/* Miniature schematic preview */}
        <div className="relative h-32 w-full border-b border-[var(--border-divider)] overflow-hidden">
          <CircuitThumbnail circuit={doc} theme={theme} width={280} height={128} />
          {isMain && (
            <span
              className="absolute top-2 left-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--surface-panel)]/92 text-[var(--signal-high-text)] border border-[var(--border-subtle)] pointer-events-none"
              aria-label="メイン回路"
            >
              <Star className="w-2.5 h-2.5 fill-current" />
              メイン
            </span>
          )}
        </div>

        {/* Card metadata & quiet secondary actions */}
        <div className="p-3 flex flex-col gap-2">
          <div className="flex items-start justify-between gap-2 min-h-[26px]">
            {isEditing ? (
              <form
                className="relative z-10 flex items-center gap-1 flex-1 min-w-0"
                onClick={(e) => e.stopPropagation()}
                onSubmit={(e) => {
                  e.preventDefault();
                  commitRename();
                }}
              >
                <input
                  type="text"
                  value={editingName}
                  autoFocus
                  maxLength={80}
                  onChange={(e) => setEditingName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setEditingId(null);
                    }
                  }}
                  aria-label="回路名を編集"
                  className="flex-1 min-w-0 h-7 px-2 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] focus:outline-none focus:border-[var(--text-secondary)]"
                />
                <button
                  type="submit"
                  aria-label="名前を確定"
                  className="h-7 w-7 rounded-md bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  aria-label="キャンセル"
                  className="h-7 w-7 rounded-md text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <h3 className="text-[13px] font-semibold text-[var(--text-primary)] truncate leading-snug pt-0.5 min-w-0 flex-1">
                <a
                  href={circuitHref}
                  data-testid={`home-circuit-link-${doc.id}`}
                  title={`${doc.name} (${circuitHref})`}
                  onClick={(e) => {
                    if (isDeleting) {
                      e.preventDefault();
                      return;
                    }
                    if (!isPlainLeftClick(e)) return;
                    e.preventDefault();
                    triggerLaunch(
                      doc.id,
                      () => onOpenCircuit(doc.id),
                      e.currentTarget.closest('article'),
                    );
                  }}
                  className="text-inherit no-underline focus-visible:outline-none after:content-[''] after:absolute after:inset-0 after:z-0"
                >
                  {doc.name}
                </a>
              </h3>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono-tabular text-[var(--text-muted)] truncate">
              {doc.nodes.length}部品 · {doc.wires.length}配線
              {!isSample &&
                ` · ${formatDateCompact(openedAtMap[doc.id] ?? doc.updatedAt)}`}
            </span>

            {!isEditing && (
              <div
                className="relative z-10 flex items-center gap-0.5 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                {!isSample && (
                  <button
                    type="button"
                    onClick={() => onSetMainCircuit(isMain ? null : doc.id)}
                    aria-label={isMain ? 'メイン設定を解除' : 'メイン回路に設定'}
                    title={isMain ? 'メイン設定を解除' : 'メイン回路に設定'}
                    className={`h-7 w-7 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                      isMain
                        ? 'text-[var(--signal-high-text)] hover:bg-[var(--surface-hover)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${isMain ? 'fill-current' : ''}`} />
                  </button>
                )}
                {!isSample && (
                  <button
                    type="button"
                    data-testid={`home-rename-${doc.id}`}
                    onClick={() => startRename(doc)}
                    aria-label="名前を変更"
                    title="名前を変更"
                    className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  data-testid={`home-duplicate-${doc.id}`}
                  onClick={() => onDuplicateCircuit(doc.id)}
                  aria-label="複製"
                  title="複製"
                  className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                >
                  <CopyPlus className="w-3.5 h-3.5" />
                </button>
                {canDelete && (
                  <button
                    type="button"
                    data-testid={`home-delete-${doc.id}`}
                    onClick={() => setPendingDeleteDoc(doc)}
                    aria-label="削除"
                    title="ゴミ箱へ移動"
                    className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <WarmTooltipGroup delay={240} warmWindow={400} travel={220} lean={3}>
      <div
        data-testid="home-screen"
        style={launchingTarget ? { transformOrigin: launchOrigin } : undefined}
        className={`w-full h-full flex flex-col overflow-hidden bg-[var(--surface-canvas)] text-[var(--text-primary)] ${
          launchingTarget
            ? 'animate-home-exit'
            : animateEnter
              ? 'animate-home-enter'
              : ''
        }`}
      >
        {/* Clean Home Header */}
        <header
          data-home-interactive="true"
          className="h-12 shrink-0 z-30 bg-[var(--surface-panel)] border-b border-[var(--border-subtle)] px-3 sm:px-5 flex items-center justify-between gap-2"
        >
          <a
            href={HOME_PATH}
            onClick={(e) => {
              if (!isPlainLeftClick(e)) return;
              e.preventDefault();
            }}
            className="flex items-center gap-2 no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-secondary)] rounded-md"
          >
            <img
              src="/favicon.svg"
              alt=""
              className="w-[22px] h-[22px] rounded-[5px] shrink-0 block"
            />
            <span className="text-[14px] font-semibold tracking-tight text-[var(--text-primary)]">
              LogiGrid
            </span>
          </a>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {cloudUser && (
              <button
                type="button"
                onClick={onOpenAccount}
                data-testid="home-sync-status"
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
              content="このサイトについて（教育・利用案内）"
              side="bottom"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
            >
              <button
                type="button"
                data-testid="home-about-button"
                onClick={() => {
                  aboutSectionRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                  });
                }}
                aria-label="このサイトについて"
                className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors shrink-0 cursor-pointer"
              >
                <Info className="w-4 h-4" />
              </button>
            </WarmTooltip>

            <WarmTooltip
              content={theme === 'dark' ? 'ライトモードに切替' : 'ダークモードに切替'}
              side="bottom"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
            >
              <button
                type="button"
                data-testid="home-theme-toggle"
                onClick={onToggleTheme}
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
                data-testid="home-settings-button"
                onClick={onOpenSettings}
                aria-label="設定"
                className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors shrink-0 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            </WarmTooltip>

            {/* Clean Standalone Circular Account Icon */}
            <WarmTooltip
              content={
                cloudUser
                  ? `${cloudUser.displayName || cloudUser.email} (${syncLabel})`
                  : 'Googleアカウントでログインして同期'
              }
              side="bottom"
              size="sm"
              surfaceColor={tip.surfaceColor}
              inkColor={tip.inkColor}
            >
              <button
                type="button"
                data-testid="home-account-button"
                onClick={onOpenAccount}
                aria-label={cloudUser ? 'アカウントと同期設定' : 'ログイン'}
                className="w-8 h-8 rounded-full p-0 border-0 bg-transparent overflow-hidden flex items-center justify-center shrink-0 transition-opacity hover:opacity-85 cursor-pointer"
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

        {/* Refined Architectural Drafting Stage Backdrop */}
        <div
          data-testid="home-grid-backdrop"
          onClick={handleBackdropClick}
          className="relative flex-1 overflow-y-auto overflow-x-hidden home-stage-bg cursor-default"
        >
          {/* Atmospheric skylight glow, radially masked precision grid, and optical framing rails */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[560px] overflow-hidden"
          >
            <div className="absolute inset-0 home-stage-glow" />
            <div className="absolute inset-0 home-stage-grid" />
            <div className="hidden lg:block max-w-5xl mx-auto h-full relative">
              <div className="absolute left-0 top-0 bottom-0 w-px home-stage-rail-v" />
              <div className="absolute right-0 top-0 bottom-0 w-px home-stage-rail-v" />
              {/* Minimal optical drafting ticks flanking the hero */}
              <svg
                viewBox="0 0 12 12"
                className="w-3 h-3 absolute -left-[5.5px] top-[92px] text-[var(--text-muted)] opacity-45"
              >
                <path
                  d="M6 1V11M1 6H11"
                  stroke="currentColor"
                  strokeWidth="1"
                  strokeLinecap="round"
                />
              </svg>
              <svg
                viewBox="0 0 12 12"
                className="w-3 h-3 absolute -right-[5.5px] top-[92px] text-[var(--text-muted)] opacity-45"
              >
                <path
                  d="M6 1V11M1 6H11"
                  stroke="currentColor"
                  strokeWidth="1"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>

          <div className="relative z-[1] max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-9 pb-24 space-y-7">
            {/* Refined Architectural TechText Hero */}
            <section className="flex flex-col items-center text-center pt-1 sm:pt-3 pb-3">
              <h1 className="sr-only">LogiGrid — 論理回路シミュレータ</h1>
              <div
                data-home-interactive="true"
                data-testid="home-tech-title"
                className="w-full max-w-[680px] h-[96px] sm:h-[136px] cursor-default"
              >
                <TechText
                  text="LogiGrid"
                  fontFamily="'Plus Jakarta Sans', sans-serif"
                  fontWeight={700}
                  fontSize={isCompactViewport ? 74 : 114}
                  letterSpacing={-0.04}
                  align="center"
                  color={theme === 'dark' ? '#F4F4F5' : '#18181B'}
                  accentColor={theme === 'dark' ? '#F59E0B' : '#D97706'}
                  reveal="letter"
                  lineStyle="dashed"
                  dashLength={4}
                  dashGap={2.5}
                  strokeWidth={1.4}
                  specks={isCompactViewport ? 8 : 10}
                  selection
                  labels
                  guides={!isCompactViewport}
                  draggable
                  clickKick
                  sweep={false}
                  speed={0.65}
                  intro={heroIntroMode}
                  introDuration={1.35}
                  style={undefined}
                />
              </div>
              <p
                data-home-interactive="true"
                className="text-xs sm:text-[13px] text-[var(--text-secondary)] tracking-[0.16em] font-medium cursor-default -mt-1"
              >
                論理回路シミュレータ
              </p>
            </section>

            {/* Subtle gradient architectural horizon rule */}
            <div className="h-px w-full home-stage-horizon" aria-hidden="true" />

            {/* Clean Search & Import Utility Strip */}
            <div
              data-home-interactive="true"
              className="flex items-center justify-between gap-2 cursor-default"
            >
              <div className="relative flex-1 sm:max-w-xs min-w-0">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="回路・課題名で検索..."
                  aria-label="回路・課題名で検索"
                  className="w-full h-9 pl-9 pr-8 rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="検索をクリア"
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 px-3 rounded-lg bg-[var(--surface-panel)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <span className="hidden sm:inline">JSON読み込み</span>
                  <span className="sm:hidden">読込</span>
                </button>
              </div>
            </div>

            {importError && (
              <div
                data-home-interactive="true"
                className="p-3 rounded-lg bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)] flex items-center justify-between gap-2 cursor-default"
              >
                <span>{importError}</span>
                <button
                  type="button"
                  onClick={() => setImportError(null)}
                  className="p-1 rounded hover:bg-[var(--surface-hover)] cursor-pointer"
                  aria-label="閉じる"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Section 1: My Circuits — New Creation card lives seamlessly alongside circuit cards */}
            <section className="space-y-3">
              <div
                data-home-interactive="true"
                className="inline-flex items-center gap-2 cursor-default"
              >
                <h2 className="text-xs font-semibold text-[var(--text-secondary)]">
                  マイ回路
                </h2>
                <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                  {orderedUserCircuits.length}
                </span>
              </div>

              <div
                data-testid="home-my-circuits-grid"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
              >
                {renderNewCircuitCard()}
                {orderedUserCircuits.map((doc) => renderCircuitCard(doc, false))}
              </div>
            </section>

            {/* Section 2: Level-Based Quizzes & Challenges (Collapsible) */}
            <HomeChallengesSection
              progressMap={challengeProgress}
              searchQuery={searchQuery}
              theme={theme}
              launchingTarget={launchingTarget}
              onOpenChallenge={(challengeId, originEl) => {
                triggerLaunch(
                  challengeId,
                  () => onOpenChallenge(challengeId),
                  originEl,
                );
              }}
            />

            {/* Section 3: Sample Circuits (Collapsible) */}
            {sampleCircuits.length > 0 && (() => {
              const isSamplesExpanded = normalizedQuery.length > 0 || !isSamplesCollapsed;
              return (
                <section className="space-y-3">
                  <button
                    type="button"
                    data-home-interactive="true"
                    data-testid="home-samples-toggle"
                    aria-expanded={isSamplesExpanded}
                    aria-controls="home-samples-grid"
                    onClick={toggleSamplesCollapsed}
                    className="group/toggle inline-flex items-center gap-1.5 py-1 pr-2 -ml-1 pl-1 rounded-md hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[var(--text-muted)] group-hover/toggle:text-[var(--text-primary)] transition-transform duration-200 ${
                        isSamplesExpanded ? 'rotate-0' : '-rotate-90'
                      }`}
                    />
                    <h2 className="text-xs font-semibold text-[var(--text-secondary)] group-hover/toggle:text-[var(--text-primary)] transition-colors">
                      サンプル回路
                    </h2>
                    <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                      {sampleCircuits.length}
                    </span>
                  </button>

                  <div
                    id="home-samples-grid"
                    data-testid="home-samples-grid"
                    className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
                      isSamplesExpanded
                        ? 'grid-rows-[1fr] opacity-100'
                        : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-0.5 pb-1">
                        {sampleCircuits.map((doc) => renderCircuitCard(doc, true))}
                      </div>
                    </div>
                  </div>
                </section>
              );
            })()}

            {/* Concise Site Overview */}
            <footer
              ref={aboutSectionRef}
              id="about-logigrid"
              data-home-interactive="true"
              data-testid="home-site-about"
              aria-labelledby="about-logigrid-heading"
              className="mt-6 pt-8 border-t border-[var(--border-subtle)] cursor-default"
            >
              <div className="surface-card rounded-xl border border-[var(--border-subtle)] p-5 sm:p-6 space-y-5">
                <div className="space-y-1.5">
                  <h2
                    id="about-logigrid-heading"
                    className="text-sm font-semibold text-[var(--text-primary)] tracking-tight"
                  >
                    LogiGrid について
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    LogiGrid は、ブラウザ上で論理回路を組み立てて動作を確認できる学習用シミュレータです。高校「情報I」や大学の授業、独学でのデジタル回路の理解に活用できます。
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4 border-t border-[var(--border-divider)]">
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                      基本から発展まで
                    </h3>
                    <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                      AND・OR・NOT などの基本ゲートから、半加算器・全加算器、7セグメント表示器、Dフリップフロップや同期カウンタまで対応しています。
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                      直感的に設計・検証
                    </h3>
                    <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                      部品をつなぐだけで信号の変化と真理値表をリアルタイムに確認できます。複数ゲートをまとめて独自ICとして再利用することも可能です。
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                      すぐに使える・共有できる
                    </h3>
                    <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                      インストール不要で PC・タブレット・スマートフォンから利用できます。作成した回路は端末に自動保存され、JSON形式での書き出し・読み込みにも対応しています。
                    </p>
                  </div>
                </div>
              </div>
            </footer>
          </div>
        </div>

        <ConfirmDeleteModal
          isOpen={pendingDeleteDoc !== null}
          circuitName={pendingDeleteDoc?.name ?? ''}
          onConfirm={handleConfirmDelete}
          onCancel={() => setPendingDeleteDoc(null)}
        />
      </div>
    </WarmTooltipGroup>
  );
}
