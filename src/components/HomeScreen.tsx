import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  CopyPlus,
  Cpu,
  Layers,
  LayoutGrid,
  List,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  Upload,
  User,
  Workflow,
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
import type { SharedCircuitRecord } from '../types/share';
import { CHALLENGES } from '../utils/challenges';
import {
  classifyCircuitKind,
  formatExactTimestamp,
  formatRelativeEditedAt,
} from '../utils/relativeTime';
import {
  getCircuitPath,
  HOME_PATH,
  isPlainLeftClick,
  NEW_CIRCUIT_PATH,
} from '../utils/routes';
import { isSampleCircuitId, sortCircuitsByRecency } from '../utils/storage';
import { CANVAS_THEMES } from '../utils/theme';
import { motion } from 'motion/react';
import { BrandLogo } from './BrandLogo';
import { CircuitThumbnail } from './CircuitThumbnail';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { HomeChallengesSection } from './HomeChallengesSection';
import { HomeCommunitySection } from './HomeCommunitySection';
import { ThemedGlideSelect } from './ThemedGlideSelect';

let hasPlayedHeroIntro = false;

type HomeTab = 'my' | 'community' | 'challenges' | 'samples';
type HomeSortMode = 'recent' | 'name' | 'size';
type HomeViewMode = 'grid' | 'list';

const HOME_SORT_OPTIONS: ReadonlyArray<{
  value: HomeSortMode;
  label: string;
  tag: string;
}> = [
  { value: 'recent', label: '最近使った順', tag: '履歴' },
  { value: 'name', label: '名前順', tag: 'A→Z' },
  { value: 'size', label: '規模順', tag: '部品数' },
];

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
  communityCircuits: SharedCircuitRecord[];
  mySharedCircuits: SharedCircuitRecord[];
  likedShareIds: Set<string>;
  communityLoading: boolean;
  communityError: string | null;
  onRefreshCommunity: () => void;
  onOpenSharedCircuit: (shareId: string) => void;
  onToggleLikeShared: (record: SharedCircuitRecord) => void;
  onManageSharedCircuit?: (record: SharedCircuitRecord) => void;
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

function renderCircuitTypeIcon(doc: CircuitDocument, isSample: boolean) {
  const kind = classifyCircuitKind(doc.nodes, isSample);
  if (kind === 'sample') {
    return (
      <span
        className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-violet-500/90 text-white shrink-0"
        aria-hidden="true"
      >
        <BookOpen className="w-2.5 h-2.5" strokeWidth={2.4} />
      </span>
    );
  }
  if (kind === 'complex') {
    return (
      <span
        className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-500/90 text-white shrink-0"
        aria-hidden="true"
      >
        <Cpu className="w-2.5 h-2.5" strokeWidth={2.4} />
      </span>
    );
  }
  if (kind === 'sequential') {
    return (
      <span
        className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/90 text-white shrink-0"
        aria-hidden="true"
      >
        <Layers className="w-2.5 h-2.5" strokeWidth={2.4} />
      </span>
    );
  }
  return (
    <span
      className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#3976D8] text-white shrink-0"
      aria-hidden="true"
    >
      <Workflow className="w-2.5 h-2.5" strokeWidth={2.4} />
    </span>
  );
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
  communityCircuits,
  mySharedCircuits,
  likedShareIds,
  communityLoading,
  communityError,
  onRefreshCommunity,
  onOpenSharedCircuit,
  onToggleLikeShared,
  onManageSharedCircuit,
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
  const [activeTab, setActiveTab] = useState<HomeTab>(() => {
    try {
      const saved = window.localStorage.getItem('logigrid.home.activeTab');
      if (
        saved === 'my' ||
        saved === 'community' ||
        saved === 'challenges' ||
        saved === 'samples'
      ) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return 'my';
  });
  const [sortMode, setSortMode] = useState<HomeSortMode>(() => {
    try {
      const saved = window.localStorage.getItem('logigrid.home.sort');
      if (saved === 'recent' || saved === 'name' || saved === 'size') {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return 'recent';
  });
  const [viewMode, setViewMode] = useState<HomeViewMode>(() => {
    try {
      const saved = window.localStorage.getItem('logigrid.home.view');
      if (saved === 'grid' || saved === 'list') {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return 'grid';
  });
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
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
  const workspaceSectionRef = useRef<HTMLDivElement>(null);
  const aboutSectionRef = useRef<HTMLElement>(null);
  const [isCompactViewport, setIsCompactViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 560 : false,
  );
  const [heroIntroMode] = useState<'metrics' | 'none'>(() =>
    hasPlayedHeroIntro ? 'none' : 'metrics',
  );

  const selectTab = (tab: HomeTab) => {
    setActiveTab(tab);
    setOpenMenuId(null);
    try {
      window.localStorage.setItem('logigrid.home.activeTab', tab);
    } catch {
      // Ignore storage errors
    }
  };

  const selectSort = (next: HomeSortMode) => {
    setSortMode(next);
    try {
      window.localStorage.setItem('logigrid.home.sort', next);
    } catch {
      // Ignore storage errors
    }
  };

  const selectView = (next: HomeViewMode) => {
    setViewMode(next);
    try {
      window.localStorage.setItem('logigrid.home.view', next);
    } catch {
      // Ignore storage errors
    }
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

  // Close card overflow menu on outside pointerdown or Escape
  useEffect(() => {
    if (!openMenuId) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-card-menu-root="true"]')) return;
      setOpenMenuId(null);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuId]);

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

  const sortedByRecency = useMemo(
    () => sortCircuitsByRecency(circuits, activeCircuitId, openedAtMap),
    [circuits, activeCircuitId, openedAtMap],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredCircuits = useMemo(() => {
    if (!normalizedQuery) return sortedByRecency;
    return sortedByRecency.filter((c) =>
      c.name.toLowerCase().includes(normalizedQuery),
    );
  }, [sortedByRecency, normalizedQuery]);

  const userCircuits = useMemo(() => {
    const raw = filteredCircuits.filter((c) => !isSampleCircuitId(c.id));
    if (sortMode === 'name') {
      return [...raw].sort((a, b) => a.name.localeCompare(b.name, 'ja'));
    }
    if (sortMode === 'size') {
      return [...raw].sort(
        (a, b) =>
          b.nodes.length + b.wires.length - (a.nodes.length + a.wires.length),
      );
    }
    return raw;
  }, [filteredCircuits, sortMode]);

  const sampleCircuits = useMemo(
    () => filteredCircuits.filter((c) => isSampleCircuitId(c.id)),
    [filteredCircuits],
  );

  // Move main circuit to the front of user circuits if present
  const orderedUserCircuits = useMemo(() => {
    if (!mainCircuitId) return userCircuits;
    const main = userCircuits.find((c) => c.id === mainCircuitId);
    if (!main) return userCircuits;
    return [main, ...userCircuits.filter((c) => c.id !== mainCircuitId)];
  }, [userCircuits, mainCircuitId]);

  const matchingChallengeCount = useMemo(() => {
    if (!normalizedQuery) return CHALLENGES.length;
    return CHALLENGES.filter((ch) => {
      const hay = `${ch.title} ${ch.concept} ${ch.summary} ${ch.mission} lv.${ch.level}`.toLowerCase();
      return hay.includes(normalizedQuery);
    }).length;
  }, [normalizedQuery]);

  const totalUserCount = useMemo(
    () => circuits.filter((c) => !isSampleCircuitId(c.id)).length,
    [circuits],
  );

  const startRename = (doc: CircuitDocument) => {
    setOpenMenuId(null);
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
        selectTab('my');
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

  const renderCardMenuDropdown = (doc: CircuitDocument, isSample: boolean) => {
    const isMain = doc.id === mainCircuitId;
    const canDelete = !isSample && circuits.length > 1;

    return (
      <div
        role="menu"
        data-testid={`home-card-menu-list-${doc.id}`}
        className="absolute right-0 top-9 z-40 w-44 rounded-xl surface-floating border border-[var(--border-strong)] shadow-[0_10px_28px_rgba(15,23,42,0.14)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.48)] py-1"
      >
        {!isSample && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpenMenuId(null);
              onSetMainCircuit(isMain ? null : doc.id);
            }}
            className="w-full px-3 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Star
              className={`w-3.5 h-3.5 shrink-0 ${
                isMain
                  ? 'text-amber-500 fill-current'
                  : 'text-[var(--text-muted)]'
              }`}
            />
            <span>{isMain ? 'メイン設定を解除' : 'メイン回路に設定'}</span>
          </button>
        )}

        {!isSample && (
          <button
            type="button"
            role="menuitem"
            data-testid={`home-rename-${doc.id}`}
            onClick={() => startRename(doc)}
            className="w-full px-3 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
            <span>名前を変更</span>
          </button>
        )}

        <button
          type="button"
          role="menuitem"
          data-testid={`home-duplicate-${doc.id}`}
          onClick={() => {
            setOpenMenuId(null);
            onDuplicateCircuit(doc.id);
            if (isSample) {
              selectTab('my');
            }
          }}
          className="w-full px-3 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-2 transition-colors cursor-pointer"
        >
          <CopyPlus className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
          <span>{isSample ? '複製してマイ回路へ' : '複製'}</span>
        </button>

        {canDelete && (
          <>
            <div
              className="my-1 h-px bg-[var(--border-divider)]"
              aria-hidden="true"
            />
            <button
              type="button"
              role="menuitem"
              data-testid={`home-delete-${doc.id}`}
              onClick={() => {
                setOpenMenuId(null);
                setPendingDeleteDoc(doc);
              }}
              className="w-full px-3 py-2 text-left text-xs font-medium text-[var(--danger-text)] hover:bg-[var(--danger-bg)] flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>ゴミ箱へ移動</span>
            </button>
          </>
        )}
      </div>
    );
  };

  const renderCardMenu = (doc: CircuitDocument, isSample: boolean) => {
    const isOpen = openMenuId === doc.id;

    return (
      <div
        data-card-menu-root="true"
        className="relative z-10 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          data-testid={`home-card-menu-${doc.id}`}
          aria-label={`${doc.name} の操作メニュー`}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          onClick={() => setOpenMenuId((prev) => (prev === doc.id ? null : doc.id))}
          className={`h-7 w-7 rounded-md flex items-center justify-center transition-all duration-150 cursor-pointer ${
            isOpen
              ? 'opacity-100 bg-[var(--surface-active)] text-[var(--text-primary)]'
              : 'opacity-55 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
          }`}
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>

        {isOpen && renderCardMenuDropdown(doc, isSample)}
      </div>
    );
  };

  const renderFloatingCardCapsule = (doc: CircuitDocument, isSample: boolean) => {
    const isMain = doc.id === mainCircuitId;
    const isOpen = openMenuId === doc.id;
    const alwaysVisible = isMain || isOpen;

    return (
      <div
        data-card-menu-root="true"
        onClick={(e) => e.stopPropagation()}
        className={`absolute top-2.5 right-2.5 z-20 transition-all duration-150 ${
          alwaysVisible
            ? 'opacity-100'
            : 'opacity-95 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
        }`}
      >
        <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-white/95 dark:bg-[#232F44]/95 backdrop-blur-sm shadow-[0_2px_8px_rgba(15,23,42,0.10)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.42)] ring-1 ring-slate-900/[0.08] dark:ring-white/[0.12]">
          {!isSample ? (
            <button
              type="button"
              data-testid={`home-star-${doc.id}`}
              aria-pressed={isMain}
              aria-label={isMain ? `${doc.name} のメイン設定を解除` : `${doc.name} をメイン回路に設定`}
              title={isMain ? 'メイン設定を解除' : 'メイン回路にピン留め'}
              onClick={() => onSetMainCircuit(isMain ? null : doc.id)}
              className={`h-7 w-7 rounded-[9px] flex items-center justify-center transition-colors cursor-pointer ${
                isMain
                  ? 'text-amber-500 hover:bg-amber-500/12'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${isMain ? 'fill-current' : ''}`} />
            </button>
          ) : (
            <button
              type="button"
              data-testid={`home-quick-fork-${doc.id}`}
              aria-label={`${doc.name} を複製してマイ回路へ`}
              title="複製してマイ回路へ"
              onClick={() => {
                setOpenMenuId(null);
                onDuplicateCircuit(doc.id);
                selectTab('my');
              }}
              className="h-7 w-7 rounded-[9px] text-[var(--text-secondary)] hover:text-[var(--brand-primary)] hover:bg-[var(--surface-hover)] flex items-center justify-center transition-colors cursor-pointer"
            >
              <CopyPlus className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            data-testid={`home-card-menu-${doc.id}`}
            aria-label={`${doc.name} の操作メニュー`}
            aria-haspopup="menu"
            aria-expanded={isOpen}
            onClick={() => setOpenMenuId((prev) => (prev === doc.id ? null : doc.id))}
            className={`h-7 w-7 rounded-[9px] flex items-center justify-center transition-colors cursor-pointer ${
              isOpen
                ? 'bg-[var(--surface-active)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
            }`}
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>

        {isOpen && renderCardMenuDropdown(doc, isSample)}
      </div>
    );
  };

  const renderNewCircuitCard = () => {
    const isLaunching = launchingTarget === '__new__';
    if (viewMode === 'list') {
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
          className={`group px-2.5 py-2.5 rounded-lg hover:bg-[var(--surface-hover)]/65 transition-colors cursor-pointer flex items-center gap-3.5 no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] ${
            isLaunching ? 'animate-card-launch' : ''
          }`}
        >
          <div className="w-16 aspect-[16/10] rounded-lg bg-[#ECF0F6] dark:bg-[#141B29] p-1 shrink-0">
            <div className="w-full h-full rounded-[5px] border border-dashed border-[var(--border-strong)] group-hover:border-[var(--brand-primary)]/70 bg-white/80 dark:bg-[#222D40]/75 flex items-center justify-center text-[var(--text-secondary)] group-hover:text-[var(--brand-primary)] transition-colors">
              <Plus strokeWidth={2.2} className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-semibold tracking-[-0.01em] text-[var(--text-primary)] group-hover:text-[var(--brand-primary)] transition-colors truncate">
              新しい回路を作成
            </div>
            <div className="text-[12px] text-[var(--text-muted)] truncate">
              空のキャンバスから自由に設計を始める
            </div>
          </div>
        </a>
      );
    }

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
        className={`group flex flex-col no-underline cursor-pointer focus-visible:outline-none ${
          isLaunching ? 'animate-card-launch' : ''
        }`}
      >
        {/* Canva-inspired recessed matte tray with elevated dashed blueprint sheet */}
        <div className="relative aspect-[16/10] w-full rounded-2xl bg-[#ECF0F6]/80 dark:bg-[#141B29]/90 group-hover:bg-[#E4EAF3] dark:group-hover:bg-[#101622] dark:ring-1 dark:ring-inset dark:ring-white/[0.05] transition-colors duration-200 group-focus-visible:ring-2 group-focus-visible:ring-[var(--brand-primary)]">
          <div
            className="absolute inset-3.5 sm:inset-4 rounded-[10px] border border-dashed border-[var(--border-strong)]/85 group-hover:border-[var(--brand-primary)]/70 bg-white/80 dark:bg-[#222D40]/75 group-hover:bg-white dark:group-hover:bg-[#253146] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.018] flex items-center justify-center"
            style={{
              backgroundImage: `radial-gradient(circle, ${palette.gridDot} 0.85px, transparent 0.85px)`,
              backgroundSize: '18px 18px',
            }}
          >
            <div className="w-10 h-10 rounded-full bg-white dark:bg-[#2B384F] shadow-[0_2px_8px_rgba(15,23,42,0.07)] dark:shadow-[0_3px_10px_rgba(0,0,0,0.35)] ring-1 ring-slate-900/[0.07] dark:ring-white/[0.10] group-hover:ring-[var(--brand-primary)]/45 text-[var(--text-secondary)] group-hover:text-[var(--brand-primary)] group-hover:scale-105 flex items-center justify-center transition-all duration-150">
              <Plus strokeWidth={2.2} className="w-4.5 h-4.5" />
            </div>
          </div>
        </div>

        {/* Clean Canva-aligned caption */}
        <div className="pt-2.5 px-0.5 flex flex-col gap-1">
          <h3 className="text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] group-hover:text-[var(--brand-primary)] transition-colors truncate leading-snug">
            新しい回路を作成
          </h3>
          <div className="flex items-center gap-1.5 text-[12px] text-[var(--text-muted)] truncate">
            <span
              className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[var(--border-strong)]/70 dark:bg-white/15 text-[var(--text-secondary)] shrink-0"
              aria-hidden="true"
            >
              <Plus className="w-2.5 h-2.5" strokeWidth={2.8} />
            </span>
            <span className="truncate">空のキャンバスから始める</span>
          </div>
        </div>
      </a>
    );
  };

  const renderCircuitCard = (doc: CircuitDocument, isSample: boolean, asList = false) => {
    const isMain = doc.id === mainCircuitId;
    const isEditing = editingId === doc.id;
    const isDuplicated = doc.id === recentlyDuplicatedId;
    const isDeleting = deletingIds.has(doc.id);
    const isLaunching = launchingTarget === doc.id;
    const isMenuOpen = openMenuId === doc.id;
    const circuitHref = getCircuitPath(doc.id);
    const editedTimestamp = openedAtMap[doc.id] ?? doc.updatedAt;
    const relativeTime = formatRelativeEditedAt(editedTimestamp);
    const exactTime = formatExactTimestamp(editedTimestamp);

    if (asList) {
      return (
        <article
          key={doc.id}
          data-home-interactive="true"
          data-testid={`home-circuit-card-${doc.id}`}
          className={`group relative px-2.5 py-2.5 rounded-lg hover:bg-[var(--surface-hover)]/65 transition-colors flex items-center gap-3.5 ${
            isMenuOpen ? 'z-20 bg-[var(--surface-hover)]/50' : 'z-0'
          } ${isDuplicated ? 'animate-card-duplicate' : ''} ${
            isDeleting ? 'animate-card-delete' : ''
          } ${isLaunching ? 'animate-card-launch' : ''}`}
        >
          <div className="w-16 aspect-[16/10] rounded-lg bg-[#ECF0F6] dark:bg-[#141B29] p-1 shrink-0">
            <div className="w-full h-full rounded-[5px] bg-white dark:bg-[#222D40] shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/[0.05] dark:ring-white/[0.08] overflow-hidden">
              <CircuitThumbnail circuit={doc} theme={theme} width={128} height={80} compact />
            </div>
          </div>

          <div className="min-w-0 flex-1 flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              {isEditing ? (
                <form
                  className="relative z-10 flex items-center gap-1"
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
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    aria-label="回路名を編集"
                    className="flex-1 min-w-0 h-7 px-2 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-primary)]"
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
                <div className="flex items-center gap-1.5 min-w-0">
                  {renderCircuitTypeIcon(doc, isSample)}
                  {isMain && (
                    <Star
                      className="w-3.5 h-3.5 text-amber-500 fill-current shrink-0"
                      aria-label="メイン回路"
                    />
                  )}
                  <h3 className="text-[13.5px] font-semibold tracking-[-0.01em] text-[var(--text-primary)] group-hover:text-[var(--brand-primary)] transition-colors truncate">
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
                </div>
              )}

              <div className="sm:hidden mt-0.5 text-[11.5px] text-[var(--text-muted)] truncate">
                <span className="font-mono-tabular">
                  {doc.nodes.length}部品 · {doc.wires.length}配線
                </span>
                {!isSample && ` · ${relativeTime}`}
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-3 text-[12px] text-[var(--text-muted)] shrink-0">
              <span className="font-mono-tabular">
                {doc.nodes.length}部品 · {doc.wires.length}配線
              </span>
              {!isSample && (
                <span className="w-24 text-right truncate" title={exactTime}>
                  {relativeTime}
                </span>
              )}
            </div>
          </div>

          {!isEditing && renderCardMenu(doc, isSample)}
        </article>
      );
    }

    return (
      <article
        key={doc.id}
        data-home-interactive="true"
        data-testid={`home-circuit-card-${doc.id}`}
        className={`group relative flex flex-col ${
          isMenuOpen ? 'z-20' : 'z-0'
        } ${isDuplicated ? 'animate-card-duplicate' : ''} ${
          isDeleting ? 'animate-card-delete' : ''
        } ${isLaunching ? 'animate-card-launch' : ''}`}
      >
        {/* Canva-inspired recessed matte gallery tray + elevated blueprint sheet */}
        <div className="relative aspect-[16/10] w-full rounded-2xl bg-[#ECF0F6] dark:bg-[#141B29] group-hover:bg-[#E4EAF3] dark:group-hover:bg-[#101622] dark:ring-1 dark:ring-inset dark:ring-white/[0.05] transition-colors duration-200">
          <div className="absolute inset-3.5 sm:inset-4 rounded-[10px] overflow-hidden bg-white dark:bg-[#222D40] shadow-[0_2px_8px_rgba(15,23,42,0.06),0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.38)] ring-1 ring-slate-900/[0.05] dark:ring-white/[0.08] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.02] group-hover:shadow-[0_8px_20px_rgba(15,23,42,0.10)] dark:group-hover:shadow-[0_10px_24px_rgba(0,0,0,0.48)] will-change-transform">
            <CircuitThumbnail circuit={doc} theme={theme} width={360} height={225} />
          </div>

          {!isEditing && renderFloatingCardCapsule(doc, isSample)}
        </div>

        {/* Clean full-width caption & Canva-inspired circular type dot + relative edit time */}
        <div className="pt-2.5 px-0.5 flex flex-col gap-1">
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
                className="flex-1 min-w-0 h-7 px-2 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-primary)]"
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
            <h3 className="text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] group-hover:text-[var(--brand-primary)] transition-colors truncate leading-snug">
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

          <div
            className="flex items-center gap-1.5 text-[12px] text-[var(--text-muted)] truncate"
            title={!isSample ? exactTime : undefined}
          >
            {renderCircuitTypeIcon(doc, isSample)}
            <span className="truncate">
              {isSample ? (
                <span className="font-mono-tabular">
                  {doc.nodes.length}部品 · {doc.wires.length}配線
                </span>
              ) : (
                <>
                  <span>{relativeTime}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono-tabular">{doc.nodes.length}部品</span>
                </>
              )}
            </span>
          </div>
        </div>
      </article>
    );
  };

  const jumpToWorkspaceTab = (tab: HomeTab) => {
    selectTab(tab);
    workspaceSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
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
        {/* Architectural Drafting Stage Backdrop */}
        <div
          data-testid="home-grid-backdrop"
          onClick={handleBackdropClick}
          className="relative flex-1 overflow-y-auto overflow-x-hidden home-stage-bg cursor-default flex flex-col"
        >
          {/* Minimal flat dot grid backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[560px] overflow-hidden"
          >
            <div className="absolute inset-0 home-stage-grid" />
          </div>

          {/* Frosted Glass Home Header */}
          <header
            data-home-interactive="true"
            data-testid="home-header"
            className="sticky top-0 z-30 min-h-[var(--topbar-height)] shrink-0 surface-header-glass pt-[var(--safe-top)] pl-[calc(0.75rem+var(--safe-left))] pr-[calc(0.75rem+var(--safe-right))] sm:pl-[calc(1.25rem+var(--safe-left))] sm:pr-[calc(1.25rem+var(--safe-right))]"
          >
            <div className="h-12 w-full flex items-center justify-between gap-2">
            <a
              href={HOME_PATH}
              onClick={(e) => {
                if (!isPlainLeftClick(e)) return;
                e.preventDefault();
              }}
              className="flex items-center gap-2 no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] rounded-lg"
            >
              <BrandLogo size={24} className="shrink-0" />
              <span className="font-display text-[15px] font-bold tracking-tight text-[var(--text-primary)]">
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
                content="設定（テーマ・表示・データ）"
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
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors shrink-0 cursor-pointer"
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
            </div>
          </header>

          <div className="relative z-[1] w-full max-w-6xl mx-auto pl-[calc(1rem+var(--safe-left))] pr-[calc(1rem+var(--safe-right))] sm:pl-[calc(2rem+var(--safe-left))] sm:pr-[calc(2rem+var(--safe-right))] pt-5 sm:pt-8 pb-20 space-y-6 flex-1">
            {/* Compact Architectural TechText Hero */}
            <section className="flex flex-col items-center text-center pt-1 pb-2">
              <h1 className="sr-only">LogiGrid — 論理回路シミュレータ</h1>
              <div
                data-home-interactive="true"
                data-testid="home-tech-title"
                className="w-full max-w-[640px] h-[88px] sm:h-[120px] cursor-default"
              >
                <TechText
                  text="LogiGrid"
                  fontFamily="'Space Grotesk', 'IBM Plex Sans JP', sans-serif"
                  fontWeight={700}
                  fontSize={isCompactViewport ? 68 : 102}
                  letterSpacing={-0.04}
                  align="center"
                  color={theme === 'dark' ? '#F3F5FA' : '#1E293B'}
                  accentColor={theme === 'dark' ? '#60A5FA' : '#3976D8'}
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

            {/* Workspace Tabs + Search + Sort/View Controls */}
            <div ref={workspaceSectionRef} className="space-y-4">
              {/* 3-Tab Navigation Strip */}
              <div
                data-home-interactive="true"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-subtle)]"
              >
                <div
                  role="tablist"
                  aria-label="ワークスペース表示切替"
                  className="flex items-center gap-1 -mb-px overflow-x-auto"
                >
                  {(
                    [
                      {
                        id: 'my' as const,
                        label: 'マイ回路',
                        count: orderedUserCircuits.length,
                        testId: 'home-tab-my',
                      },
                      {
                        id: 'community' as const,
                        label: 'みんなの回路',
                        count: communityCircuits.length,
                        testId: 'home-tab-community',
                      },
                      {
                        id: 'challenges' as const,
                        label: 'クイズ・課題',
                        count: matchingChallengeCount,
                        testId: 'home-tab-challenges',
                      },
                      {
                        id: 'samples' as const,
                        label: 'サンプル回路',
                        count: sampleCircuits.length,
                        testId: 'home-tab-samples',
                      },
                    ] as const
                  ).map((tab) => {
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        data-testid={tab.testId}
                        onClick={() => selectTab(tab.id)}
                        className={`relative h-10 px-3 sm:px-3.5 flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          isActive
                            ? 'text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span
                          className={`text-[11px] font-mono-tabular ${
                            normalizedQuery && tab.count > 0 && !isActive
                              ? 'text-[var(--brand-primary)] font-semibold'
                              : isActive
                                ? 'text-[var(--text-secondary)]'
                                : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {tab.count}
                        </span>
                        {isActive && (
                          <motion.span
                            layoutId="home-workspace-tab-indicator"
                            transition={{
                              type: 'spring',
                              stiffness: 520,
                              damping: 36,
                            }}
                            className="absolute inset-x-1.5 bottom-0 h-[2px] bg-[var(--brand-primary)] rounded-t-full"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Search + Utility Controls */}
                <div className="flex items-center gap-2 pb-2.5 sm:pb-1.5 shrink-0">
                  <div className="relative flex-1 sm:w-52 min-w-0">
                    <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="回路・課題名で検索..."
                      aria-label="回路・課題名で検索"
                      className="w-full h-8 pl-8 pr-7 rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--brand-primary)] transition-colors"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="検索をクリア"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 h-5 w-5 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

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
                    className="h-8 px-2.5 sm:px-3 rounded-lg bg-[var(--surface-panel)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                    <span className="hidden sm:inline">JSON読込</span>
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

              {/* Tab Panel: Community Shared Circuits */}
              {activeTab === 'community' && (
                <HomeCommunitySection
                  theme={theme}
                  searchQuery={searchQuery}
                  cloudUser={cloudUser}
                  publicCircuits={communityCircuits}
                  mySharedCircuits={mySharedCircuits}
                  likedShareIds={likedShareIds}
                  loading={communityLoading}
                  error={communityError}
                  onRefresh={onRefreshCommunity}
                  onOpenShared={onOpenSharedCircuit}
                  onToggleLike={onToggleLikeShared}
                  onManageShare={onManageSharedCircuit}
                />
              )}

              {/* Tab Panel 1: My Circuits */}
              {activeTab === 'my' && (
                <motion.section
                  key="home-tab-panel-my"
                  role="tabpanel"
                  aria-label="マイ回路"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-3"
                >
                  <div
                    data-home-interactive="true"
                    className="flex items-center justify-between gap-2 flex-wrap"
                  >
                    <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                      {normalizedQuery
                        ? `一致: ${orderedUserCircuits.length} / ${totalUserCount}件`
                        : `${totalUserCount}件のマイ回路`}
                    </span>

                    <div className="flex items-center gap-2">
                      <ThemedGlideSelect<HomeSortMode>
                        theme={theme}
                        options={HOME_SORT_OPTIONS}
                        value={sortMode}
                        onChange={(val) => selectSort(val)}
                        ariaLabel="並び替え"
                        testId="home-sort-select"
                        size="sm"
                        align="right"
                        menuWidth={172}
                      />

                      <div className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--surface-panel)] p-0.5">
                        <button
                          type="button"
                          data-testid="home-view-grid"
                          onClick={() => selectView('grid')}
                          aria-label="グリッド表示"
                          aria-pressed={viewMode === 'grid'}
                          className={`h-6 w-6 rounded flex items-center justify-center transition-colors cursor-pointer ${
                            viewMode === 'grid'
                              ? 'bg-[var(--surface-active)] text-[var(--text-primary)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <LayoutGrid className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          data-testid="home-view-list"
                          onClick={() => selectView('list')}
                          aria-label="リスト表示"
                          aria-pressed={viewMode === 'list'}
                          className={`h-6 w-6 rounded flex items-center justify-center transition-colors cursor-pointer ${
                            viewMode === 'list'
                              ? 'bg-[var(--surface-active)] text-[var(--text-primary)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <List className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {viewMode === 'grid' ? (
                    <div
                      data-testid="home-my-circuits-grid"
                      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-9 pt-1"
                    >
                      {renderNewCircuitCard()}
                      {orderedUserCircuits.map((doc) => renderCircuitCard(doc, false, false))}
                    </div>
                  ) : (
                    <div
                      data-testid="home-my-circuits-grid"
                      className="flex flex-col divide-y divide-[var(--border-divider)]"
                    >
                      {renderNewCircuitCard()}
                      {orderedUserCircuits.map((doc) => renderCircuitCard(doc, false, true))}
                    </div>
                  )}

                  {normalizedQuery && orderedUserCircuits.length === 0 && (
                    <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                      「{searchQuery}」に一致するマイ回路はありません。
                      {matchingChallengeCount > 0 || sampleCircuits.length > 0
                        ? ' 他のタブに一致する項目があります。'
                        : ''}
                    </p>
                  )}
                </motion.section>
              )}

              {/* Tab Panel 2: Quizzes & Challenges */}
              {activeTab === 'challenges' && (
                <motion.div
                  key="home-tab-panel-challenges"
                  role="tabpanel"
                  aria-label="クイズ・課題"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                >
                  <HomeChallengesSection
                    progressMap={challengeProgress}
                    searchQuery={searchQuery}
                    theme={theme}
                    launchingTarget={launchingTarget}
                    embeddedInTab
                    onOpenChallenge={(challengeId, originEl) => {
                      triggerLaunch(
                        challengeId,
                        () => onOpenChallenge(challengeId),
                        originEl,
                      );
                    }}
                  />
                </motion.div>
              )}

              {/* Tab Panel 3: Sample Circuits */}
              {activeTab === 'samples' && (
                <motion.section
                  key="home-tab-panel-samples"
                  role="tabpanel"
                  aria-label="サンプル回路"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-4"
                >
                  <p className="text-[12px] text-[var(--text-muted)]">
                    閲覧・スイッチ操作専用 · 改造したい場合は開いた画面の「複製して編集」または「…」からマイ回路化できます
                  </p>

                  {sampleCircuits.length > 0 ? (
                    <div
                      id="home-samples-grid"
                      data-testid="home-samples-grid"
                      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-9 pt-1"
                    >
                      {sampleCircuits.map((doc) => renderCircuitCard(doc, true, false))}
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--text-muted)] py-10 text-center">
                      「{searchQuery}」に一致するサンプル回路はありません。
                    </p>
                  )}
                </motion.section>
              )}
            </div>

          </div>

          {/* Architectural Studio Footer */}
          <footer
            ref={aboutSectionRef}
            id="about-logigrid"
            data-home-interactive="true"
            data-testid="home-footer"
            aria-labelledby="about-logigrid-heading"
            className="relative z-[1] w-full border-t border-[var(--border-subtle)] bg-[var(--surface-panel)] cursor-default"
          >
            <div className="max-w-6xl mx-auto pl-[calc(1rem+var(--safe-left))] pr-[calc(1rem+var(--safe-right))] sm:pl-[calc(2rem+var(--safe-left))] sm:pr-[calc(2rem+var(--safe-right))] pt-7 pb-[calc(1.75rem+var(--safe-bottom))]">
              <div
                data-testid="home-site-about"
                className="grid grid-cols-1 md:grid-cols-12 gap-7 pb-6 border-b border-[var(--border-divider)]"
              >
                {/* Brand & Concise About LogiGrid */}
                <div className="md:col-span-6 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <BrandLogo size={20} className="shrink-0" />
                    <h2
                      id="about-logigrid-heading"
                      className="font-display text-sm font-bold tracking-tight text-[var(--text-primary)]"
                    >
                      LogiGrid について
                    </h2>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-md">
                    ブラウザ上で論理回路を組み立ててリアルタイムに動作確認できる学習・設計シミュレータ。基本ゲートからカスタムICの再利用、7セグ表示器や4bit CPU構成まで対応します。
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    高校「情報I」・大学授業・独学対応 · インストール不要
                  </p>
                </div>

                {/* Workspace Navigation */}
                <div className="md:col-span-3 space-y-2">
                  <h3 className="text-[11px] font-semibold tracking-wide text-[var(--text-muted)]">
                    ワークスペース
                  </h3>
                  <ul className="space-y-1.5 text-xs">
                    <li>
                      <a
                        href={NEW_CIRCUIT_PATH}
                        onClick={(e) => {
                          if (!isPlainLeftClick(e)) return;
                          e.preventDefault();
                          triggerLaunch('__new__', onCreateNew, e.currentTarget);
                        }}
                        className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors no-underline"
                      >
                        新しい回路を作成
                      </a>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => jumpToWorkspaceTab('my')}
                        className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                      >
                        マイ回路 ({totalUserCount})
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => jumpToWorkspaceTab('challenges')}
                        className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                      >
                        クイズ・課題 ({CHALLENGES.length})
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => jumpToWorkspaceTab('samples')}
                        className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                      >
                        サンプル回路
                      </button>
                    </li>
                  </ul>
                </div>

                {/* Studio Utilities */}
                <div className="md:col-span-3 space-y-2">
                  <h3 className="text-[11px] font-semibold tracking-wide text-[var(--text-muted)]">
                    ツール・設定
                  </h3>
                  <ul className="space-y-1.5 text-xs">
                    <li>
                      <button
                        type="button"
                        onClick={onOpenSettings}
                        className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                      >
                        設定を開く
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                      >
                        JSON読み込み
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={onOpenAccount}
                        className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                      >
                        {cloudUser ? 'アカウント・同期設定' : 'クラウド同期ログイン'}
                      </button>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="pt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                <span>ローカル自動保存 · JSON書き出し・クラウド同期対応</span>
                <span className="font-mono-tabular">
                  © {new Date().getFullYear()} LogiGrid
                </span>
              </div>
            </div>
          </footer>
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
