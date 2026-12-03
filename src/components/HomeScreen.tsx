import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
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
import type {
  CircuitDocument,
  CloudSyncStatus,
  CloudUserProfile,
  ThemeMode,
} from '../types/circuit';
import { sortCircuitsByRecency } from '../utils/storage';
import { CANVAS_THEMES } from '../utils/theme';
import { CircuitThumbnail } from './CircuitThumbnail';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

export interface HomeSaveNotice {
  circuitName: string;
  syncedCloud: boolean;
  savedAt: number;
}

interface HomeScreenProps {
  circuits: CircuitDocument[];
  activeCircuitId: string;
  openedAtMap: Record<string, number>;
  mainCircuitId: string | null;
  cloudUser: CloudUserProfile | null;
  cloudSyncStatus: CloudSyncStatus;
  theme: ThemeMode;
  recentlyDuplicatedId?: string | null;
  saveNotice?: HomeSaveNotice | null;
  onDismissSaveNotice?: () => void;
  onToggleTheme: () => void;
  onOpenCircuit: (id: string) => void;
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
  saveNotice,
  onDismissSaveNotice,
  onToggleTheme,
  onOpenCircuit,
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
  const deleteTimersRef = useRef<Map<string, number>>(new Map());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const aboutSectionRef = useRef<HTMLElement>(null);
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);
  const [isCompactViewport, setIsCompactViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 560 : false,
  );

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
    };
  }, []);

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

  const handleBackdropPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 2) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-home-interactive="true"]')) {
      pointerDownRef.current = null;
      return;
    }
    pointerDownRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-home-interactive="true"]')) return;
    if (editingId) {
      commitRename();
      return;
    }
    if (pointerDownRef.current) {
      const dist = Math.hypot(
        e.clientX - pointerDownRef.current.x,
        e.clientY - pointerDownRef.current.y,
      );
      pointerDownRef.current = null;
      if (dist > 8) return;
    }
    onCreateNew();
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

  const renderNewCircuitCard = () => (
    <article
      key="__create_new__"
      data-home-interactive="true"
      data-testid="home-create-circuit-btn"
      role="button"
      tabIndex={0}
      aria-label="新しい回路を作成"
      onClick={onCreateNew}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onCreateNew();
        }
      }}
      className="group surface-card rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] overflow-hidden transition-colors cursor-pointer flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-secondary)]"
    >
      {/* Matching h-32 preview zone styled as a blank drafting canvas */}
      <div
        className="relative h-32 w-full border-b border-[var(--border-divider)] overflow-hidden flex items-center justify-center"
        style={{
          backgroundColor: palette.canvasBg,
          backgroundImage: `radial-gradient(circle, ${palette.gridDot} 0.9px, transparent 0.9px)`,
          backgroundSize: '16px 16px',
        }}
      >
        {/* Subtle technical blueprint framing corners */}
        <svg
          viewBox="0 0 280 128"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <path
            d="M 88 38 H 76 V 50 M 192 38 H 204 V 50 M 88 90 H 76 V 78 M 192 90 H 204 V 78"
            fill="none"
            stroke={palette.gridMajor}
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="96"
            y1="64"
            x2="118"
            y2="64"
            stroke={palette.wireLow}
            strokeWidth="1.25"
            strokeDasharray="3 3"
            opacity="0.55"
          />
          <line
            x1="162"
            y1="64"
            x2="184"
            y2="64"
            stroke={palette.signalHigh}
            strokeWidth="1.25"
            strokeDasharray="3 3"
            opacity="0.55"
          />
        </svg>

        <span className="relative z-10 w-10 h-10 rounded-full bg-[var(--surface-panel)] border border-[var(--border-strong)] group-hover:border-[var(--signal-high)] group-hover:text-[var(--signal-high-text)] text-[var(--text-primary)] flex items-center justify-center transition-colors shadow-xs">
          <Plus className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
        </span>
      </div>

      {/* Matching metadata footer (exact same height & rhythm as circuit cards) */}
      <div className="p-3 flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2 min-h-[26px]">
          <h3 className="text-[13px] font-semibold text-[var(--text-primary)] truncate leading-snug pt-0.5">
            新しい回路を作成
          </h3>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono-tabular text-[var(--text-muted)] truncate">
            空のキャンバスから始める
          </span>
          <span
            className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors shrink-0"
            aria-hidden="true"
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </article>
  );

  const renderCircuitCard = (doc: CircuitDocument, isSample: boolean) => {
    const isMain = doc.id === mainCircuitId;
    const isEditing = editingId === doc.id;
    const isDuplicated = doc.id === recentlyDuplicatedId;
    const isDeleting = deletingIds.has(doc.id);
    const canDelete = circuits.length > 1;

    return (
      <article
        key={doc.id}
        data-home-interactive="true"
        data-testid={`home-circuit-card-${doc.id}`}
        onClick={() => {
          if (!isEditing && !isDeleting) onOpenCircuit(doc.id);
        }}
        className={`group surface-card rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] overflow-hidden transition-colors cursor-pointer flex flex-col ${
          isDuplicated ? 'animate-card-duplicate' : ''
        } ${isDeleting ? 'animate-card-delete' : ''}`}
      >
        {/* Miniature schematic preview */}
        <div className="relative h-32 w-full border-b border-[var(--border-divider)] overflow-hidden">
          <CircuitThumbnail circuit={doc} theme={theme} width={280} height={128} />
          {isMain && (
            <span
              className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--surface-panel)]/92 text-[var(--signal-high-text)] border border-[var(--border-subtle)]"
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
                className="flex items-center gap-1 flex-1 min-w-0"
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
              <h3 className="text-[13px] font-semibold text-[var(--text-primary)] truncate leading-snug pt-0.5">
                {doc.name}
              </h3>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono-tabular text-[var(--text-muted)] truncate">
              {doc.nodes.length}部品 · {doc.wires.length}配線 ·{' '}
              {formatDateCompact(openedAtMap[doc.id] ?? doc.updatedAt)}
            </span>

            {!isEditing && (
              <div
                className="flex items-center gap-0.5 shrink-0"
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
        className="w-full h-full flex flex-col overflow-hidden bg-[var(--surface-canvas)] text-[var(--text-primary)]"
      >
        {/* Clean Home Header */}
        <header
          data-home-interactive="true"
          className="h-12 shrink-0 z-30 bg-[var(--surface-panel)] border-b border-[var(--border-subtle)] px-3 sm:px-5 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <img
              src="/favicon.svg"
              alt=""
              className="w-[22px] h-[22px] rounded-[5px] shrink-0 block"
            />
            <span className="text-[14px] font-semibold tracking-tight text-[var(--text-primary)]">
              LogiGrid
            </span>
          </div>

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

        {/* Scrollable Subtle-Grid Backdrop — clicking empty grid area starts a new circuit */}
        <div
          data-testid="home-grid-backdrop"
          onPointerDown={handleBackdropPointerDown}
          onClick={handleBackdropClick}
          className="flex-1 overflow-y-auto home-grid-bg cursor-crosshair"
        >
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-28 space-y-7">
            {/* Refined Architectural TechText Hero */}
            <section className="flex flex-col items-center text-center pt-1 sm:pt-3 pb-2">
              <h1 className="sr-only">
                LogiGrid — 教育・学習向け 無料ブラウザ論理回路シミュレータ（高校情報I・デジタル回路）
              </h1>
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
                  sweep
                  speed={0.65}
                  intro="metrics"
                  introDuration={1.35}
                  style={undefined}
                />
              </div>
              <p
                data-home-interactive="true"
                className="text-xs text-[var(--text-secondary)] tracking-wide cursor-default -mt-1 max-w-xl leading-relaxed"
              >
                高校「情報I」・大学・技術研修で使える無料ブラウザ論理回路シミュレータ — カードを選ぶか、空きグリッドをタップして作成
              </p>
            </section>

            {/* Clean Search & Import Utility Strip */}
            <div
              data-home-interactive="true"
              className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-divider)] cursor-default"
            >
              <div className="relative flex-1 sm:max-w-xs min-w-0">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="回路名で検索..."
                  aria-label="回路名で検索"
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

            {/* Section 2: Sample Circuits */}
            {sampleCircuits.length > 0 && (
              <section className="space-y-3">
                <div
                  data-home-interactive="true"
                  className="inline-flex items-center gap-2 cursor-default"
                >
                  <h2 className="text-xs font-semibold text-[var(--text-secondary)]">
                    サンプル回路
                  </h2>
                  <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                    {sampleCircuits.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {sampleCircuits.map((doc) => renderCircuitCard(doc, true))}
                </div>
              </section>
            )}

            {/* Open Grid Tap Hint (intentionally NOT interactive so clicking it creates a new circuit!) */}
            <div className="pt-4 pb-2 text-center pointer-events-none">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <Plus className="w-3 h-3" />
                空きグリッドをタップして新しい回路を作成
              </span>
            </div>

            {/* Educational & Institutional Site Overview for Students, Educators, and Network Administrators */}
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
                    LogiGrid について（教育・学習・技術研修向け 論理回路シミュレータ）
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    LogiGrid は、高等学校の共通教科「情報I」におけるコンピュータの仕組みや2進数演算の授業、大学・高等専門学校のディジタル回路・情報工学演習、および企業での技術研修や独学を目的として開発された、完全無料のブラウザ完結型論理回路シミュレータです。ソフトのインストールやアカウント登録なしで、PC・タブレット・スマートフォンから安全に回路を設計・検証できます。
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4 border-t border-[var(--border-divider)]">
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                      学習・設計できる内容
                    </h3>
                    <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                      基本論理ゲート（AND・OR・NOT・NAND・NOR・XOR・XNOR）、入出力部品（INPUTスイッチ・OUTPUT LED・4bit 7セグメント表示器）、さらに発展部品（クロック発振器・Dフリップフロップ・2:1マルチプレクサ・1bit全加算器）を組み合わせて、真理値表の確認やリアルタイム信号シミュレーションを行えます。
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                      授業・研修での活用例
                    </h3>
                    <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                      基本ゲートの動作理解から、半加算器・全加算器による2進数の足し算、SRラッチによる記憶回路、4bit同期カウンタや4bitリップルキャリー加算器の構築まで段階的に学べます。複数ゲートを1つのカスタムICにまとめる機能や、JSONファイルでの課題提出・教材配布にも対応しています。
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                      学校・社内ネットワークでの安全性
                    </h3>
                    <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                      純粋な教育・技術学習用ツールとして設計されており、広告配信や課金機能はありません。シミュレーション処理はすべてお使いのブラウザ内で完結し、回路データは端末のローカルストレージに保存されます。クラウド同期は Google アカウントで任意にログインした場合のみ有効になります。
                    </p>
                  </div>
                </div>

                <div className="pt-3.5 border-t border-[var(--border-divider)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                  <span>
                    分類：教育・学習・コンピュータサイエンス / デジタル論理回路設計ツール
                  </span>
                  <span>
                    完全無料 · 登録不要 · 広告なし · ブラウザ完結
                  </span>
                </div>
              </div>
            </footer>
          </div>
        </div>

        {/* Clear Save Confirmation Banner when returning from Editor */}
        {saveNotice && (
          <div
            key={saveNotice.savedAt}
            data-home-interactive="true"
            data-testid="home-save-notice"
            role="status"
            aria-live="polite"
            className="fixed bottom-6 left-1/2 z-40 max-w-[calc(100vw-24px)] px-4 py-2.5 rounded-xl surface-floating border border-emerald-500/35 flex items-center gap-2.5 animate-save-notice"
          >
            <span className="w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            </span>
            <div className="flex items-center gap-2 min-w-0 text-xs">
              <span className="font-semibold text-[var(--text-primary)] truncate">
                「{saveNotice.circuitName}」を保存しました
              </span>
              {saveNotice.syncedCloud && (
                <span className="hidden sm:inline text-[11px] text-emerald-500 font-medium shrink-0">
                  · クラウド同期
                </span>
              )}
            </div>
            {onDismissSaveNotice && (
              <button
                type="button"
                onClick={onDismissSaveNotice}
                aria-label="通知を閉じる"
                className="h-5 w-5 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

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
