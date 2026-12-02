import type React from 'react';
import { useMemo, useRef, useState } from 'react';
import {
  Check,
  CopyPlus,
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

interface HomeScreenProps {
  circuits: CircuitDocument[];
  activeCircuitId: string;
  openedAtMap: Record<string, number>;
  mainCircuitId: string | null;
  cloudUser: CloudUserProfile | null;
  cloudSyncStatus: CloudSyncStatus;
  theme: ThemeMode;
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
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);

  const tip = CANVAS_THEMES[theme].tooltip;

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

  const renderCircuitCard = (doc: CircuitDocument, isSample: boolean) => {
    const isMain = doc.id === mainCircuitId;
    const isEditing = editingId === doc.id;
    const canDelete = circuits.length > 1;

    return (
      <article
        key={doc.id}
        data-home-interactive="true"
        data-testid={`home-circuit-card-${doc.id}`}
        onClick={() => {
          if (!isEditing) onOpenCircuit(doc.id);
        }}
        className="group surface-card rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] overflow-hidden transition-colors cursor-pointer flex flex-col"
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
                    onClick={() => onDeleteCircuit(doc.id)}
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
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-28 space-y-8">
            {/* Top Action Bar */}
            <div
              data-home-interactive="true"
              className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 cursor-default"
            >
              <div className="space-y-1">
                <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                  回路一覧
                </h1>
                <p className="text-xs text-[var(--text-secondary)]">
                  作成済みの回路を選ぶか、背景のグリッドをタップして新しく作り始められます。
                </p>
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
                  <span>読み込み</span>
                </button>
                <button
                  type="button"
                  data-testid="home-create-circuit-btn"
                  onClick={onCreateNew}
                  className="h-9 px-4 rounded-lg bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>新規作成</span>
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

            {/* Search Filter */}
            <div
              data-home-interactive="true"
              className="relative max-w-sm cursor-default"
            >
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

            {/* Section 1: My Circuits */}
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

              {orderedUserCircuits.length === 0 ? (
                <button
                  type="button"
                  data-home-interactive="true"
                  onClick={onCreateNew}
                  className="w-full py-10 px-4 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-panel)]/70 hover:bg-[var(--surface-panel)] text-center space-y-2 transition-colors cursor-pointer"
                >
                  <div className="w-9 h-9 mx-auto rounded-full bg-[var(--surface-elevated)] flex items-center justify-center text-[var(--text-primary)]">
                    <Plus className="w-4 h-4" />
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    {normalizedQuery
                      ? '一致するマイ回路がありません'
                      : '最初の回路を作成する'}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    ここをクリックするか、背景のグリッドをタップして開始できます
                  </div>
                </button>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {orderedUserCircuits.map((doc) => renderCircuitCard(doc, false))}
                </div>
              )}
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

            {/* Open Grid Tap Hint Footer (intentionally NOT interactive so clicking it creates a new circuit!) */}
            <div className="pt-8 pb-6 text-center pointer-events-none">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <Plus className="w-3 h-3" />
                空きグリッドをタップして新しい回路を作成
              </span>
            </div>
          </div>
        </div>
      </div>
    </WarmTooltipGroup>
  );
}
