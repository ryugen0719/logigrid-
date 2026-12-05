import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  CopyPlus,
  Download,
  History,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  CircuitDocument,
  CircuitSnapshot,
  CloudSyncStatus,
  CloudUserProfile,
  StorageHealth,
  ThemeMode,
  TrashedCircuit,
} from '../types/circuit';
import {
  getCircuitPath,
  isPlainLeftClick,
  NEW_CIRCUIT_PATH,
} from '../utils/routes';
import { sortCircuitsByRecency } from '../utils/storage';
import { CircuitThumbnail } from './CircuitThumbnail';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

interface CircuitsModalProps {
  isOpen: boolean;
  circuits: CircuitDocument[];
  trash: TrashedCircuit[];
  activeSnapshots: CircuitSnapshot[];
  storageHealth: StorageHealth;
  cloudUser: CloudUserProfile | null;
  cloudSyncStatus: CloudSyncStatus;
  activeCircuitId: string;
  activeCircuitName: string;
  openedAtMap: Record<string, number>;
  mainCircuitId: string | null;
  recentlyDuplicatedId?: string | null;
  theme: ThemeMode;
  onClose: () => void;
  onOpenAccount: () => void;
  onSetMainCircuit: (id: string | null) => void;
  onRenameActive: (name: string) => void;
  onCreateNew: () => void;
  onSaveAsNew: (name: string) => void;
  onSaveCheckpoint: () => void;
  onRestoreSnapshot: (snapshotId: string) => void;
  onLoadCircuit: (id: string) => void;
  onDuplicateCircuit: (id: string) => void;
  onDeleteCircuit: (id: string) => void;
  onRestoreFromTrash: (id: string) => void;
  onPurgeFromTrash: (id: string) => void;
  onExportJson: (id: string) => void;
  onExportAllJson: () => void;
  onImportJson: (jsonText: string) => { ok: boolean; error?: string; count?: number };
  onForkTemplate?: () => void;
}

type ModalTab = 'list' | 'manage';
type ListFilter = 'user' | 'samples';

function isSampleCircuit(id: string): boolean {
  return id.startsWith('sample_');
}

function formatDate(ts: number): string {
  const d = new Date(ts);
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${m}/${day} ${hh}:${mm}`;
}

export function CircuitsModal({
  isOpen,
  circuits,
  trash,
  activeSnapshots,
  activeCircuitId,
  activeCircuitName,
  openedAtMap,
  mainCircuitId,
  recentlyDuplicatedId,
  theme,
  onClose,
  onSetMainCircuit,
  onRenameActive,
  onCreateNew,
  onSaveAsNew,
  onSaveCheckpoint,
  onRestoreSnapshot,
  onLoadCircuit,
  onDuplicateCircuit,
  onDeleteCircuit,
  onRestoreFromTrash,
  onPurgeFromTrash,
  onExportJson,
  onExportAllJson,
  onImportJson,
  onForkTemplate,
}: CircuitsModalProps) {
  const [tab, setTab] = useState<ModalTab>('list');
  const [filter, setFilter] = useState<ListFilter>(() =>
    isSampleCircuit(activeCircuitId) ? 'samples' : 'user',
  );
  const [query, setQuery] = useState('');
  const [nameInput, setNameInput] = useState(activeCircuitName);

  useEffect(() => {
    setNameInput(activeCircuitName);
  }, [activeCircuitName, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setFilter(isSampleCircuit(activeCircuitId) ? 'samples' : 'user');
  }, [activeCircuitId, isOpen]);
  const [importStatus, setImportStatus] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    type: 'trash' | 'purge';
    id: string;
    name: string;
  } | null>(null);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const deleteTimersRef = useRef<Map<string, number>>(new Map());
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timers = deleteTimersRef.current;
    return () => {
      for (const timerId of timers.values()) {
        window.clearTimeout(timerId);
      }
      timers.clear();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingDelete) return;
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, pendingDelete]);

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    setDeletingIds((prev) => {
      const next = new Set(prev);
      next.add(target.id);
      return next;
    });
    const timerId = window.setTimeout(() => {
      deleteTimersRef.current.delete(target.id);
      if (target.type === 'trash') {
        onDeleteCircuit(target.id);
      } else {
        onPurgeFromTrash(target.id);
      }
      setDeletingIds((prev) => {
        if (!prev.has(target.id)) return prev;
        const next = new Set(prev);
        next.delete(target.id);
        return next;
      });
    }, 230);
    deleteTimersRef.current.set(target.id, timerId);
  };

  const sortedAll = useMemo(
    () => sortCircuitsByRecency(circuits, activeCircuitId, openedAtMap),
    [circuits, activeCircuitId, openedAtMap],
  );

  const userCount = useMemo(
    () => sortedAll.filter((c) => !isSampleCircuit(c.id)).length,
    [sortedAll],
  );
  const sampleCount = sortedAll.length - userCount;

  const visibleCircuits = useMemo(() => {
    const q = query.trim().toLowerCase();
    const byType = q
      ? sortedAll
      : sortedAll.filter((c) =>
          filter === 'samples' ? isSampleCircuit(c.id) : !isSampleCircuit(c.id),
        );
    const matched = q
      ? byType.filter((c) => c.name.toLowerCase().includes(q))
      : byType;

    // Keep active first, then pinned main circuit second
    if (!mainCircuitId || filter === 'samples' || q) return matched;
    const pinned = matched.find(
      (c) => c.id === mainCircuitId && c.id !== activeCircuitId,
    );
    if (!pinned) return matched;
    const withoutPinned = matched.filter((c) => c.id !== pinned.id);
    const activeIdx = withoutPinned.findIndex((c) => c.id === activeCircuitId);
    if (activeIdx === 0) {
      return [withoutPinned[0], pinned, ...withoutPinned.slice(1)];
    }
    return [pinned, ...withoutPinned];
  }, [sortedAll, filter, query, mainCircuitId, activeCircuitId]);

  if (!isOpen) return null;

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    onRenameActive(trimmed);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportJson(text);
      if (res.ok) {
        setImportStatus({
          type: 'ok',
          text:
            res.count && res.count > 1
              ? `${res.count}件の回路を読み込みました`
              : '回路を読み込みました',
        });
      } else {
        setImportStatus({
          type: 'error',
          text: res.error ?? 'JSONの読み込みに失敗しました',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--scrim)] flex items-end sm:items-center justify-center pt-[var(--safe-top)] px-0 pb-0 sm:pt-[calc(1rem+var(--safe-top))] sm:pb-[calc(1rem+var(--safe-bottom))] sm:pl-[calc(1rem+var(--safe-left))] sm:pr-[calc(1rem+var(--safe-right))]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="circuits-modal-title"
      data-testid="circuits-modal"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[min(86dvh,calc(100dvh-var(--safe-top)-0.75rem))] sm:max-h-[calc(100dvh-2rem-var(--safe-top)-var(--safe-bottom))] pb-[var(--safe-bottom)] sm:pb-0 pl-[var(--safe-left)] pr-[var(--safe-right)] sm:pl-0 sm:pr-0 surface-floating border border-[var(--border-subtle)] rounded-t-2xl sm:rounded-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Focused Header with Primary Action */}
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0">
          <h2
            id="circuits-modal-title"
            className="text-[15px] font-semibold text-[var(--text-primary)]"
          >
            回路を管理
          </h2>
          <div className="flex items-center gap-2">
            <a
              href={NEW_CIRCUIT_PATH}
              data-testid="circuits-create-new-btn"
              onClick={(e) => {
                if (!isPlainLeftClick(e)) return;
                e.preventDefault();
                onCreateNew();
                onClose();
              }}
              className="h-8 px-3 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer no-underline"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新規作成</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="閉じる"
              className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Clean 2-Tab Navigation */}
        <div className="px-5 border-b border-[var(--border-subtle)] flex items-center gap-5 shrink-0">
          <button
            type="button"
            data-testid="circuits-tab-list"
            onClick={() => setTab('list')}
            className={`py-2.5 text-xs font-semibold border-b-2 -mb-px transition-colors cursor-pointer ${
              tab === 'list'
                ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            回路を切り替え ({circuits.length})
          </button>
          <button
            type="button"
            data-testid="circuits-tab-manage"
            onClick={() => setTab('manage')}
            className={`py-2.5 text-xs font-semibold border-b-2 -mb-px transition-colors flex items-center gap-1.5 cursor-pointer ${
              tab === 'manage'
                ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span>この回路・バックアップ</span>
            {trash.length > 0 && (
              <span className="text-[10px] font-mono-tabular text-[var(--text-muted)]">
                ({trash.length})
              </span>
            )}
          </button>
        </div>

        {/* Tab 1: Circuit Switcher List */}
        {tab === 'list' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
            {/* Compact Search + Category Segmented Switch */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="回路名で検索..."
                  className="w-full h-8 pl-8 pr-3 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
                />
              </div>

              {!query.trim() && (
                <div className="grid grid-cols-2 p-0.5 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-subtle)] shrink-0">
                  <button
                    type="button"
                    onClick={() => setFilter('user')}
                    className={`h-7 px-3 rounded text-xs font-medium transition-colors cursor-pointer border ${
                      filter === 'user'
                        ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-transparent'
                    }`}
                  >
                    マイ回路 ({userCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilter('samples')}
                    className={`h-7 px-3 rounded text-xs font-medium transition-colors cursor-pointer border ${
                      filter === 'samples'
                        ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-transparent'
                    }`}
                  >
                    サンプル ({sampleCount})
                  </button>
                </div>
              )}
            </div>

            {visibleCircuits.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-xs text-[var(--text-muted)]">
                  {query.trim()
                    ? '該当する回路が見つかりません'
                    : 'マイ回路がまだありません'}
                </p>
                {!query.trim() && filter === 'user' && (
                  <a
                    href={NEW_CIRCUIT_PATH}
                    onClick={(e) => {
                      if (!isPlainLeftClick(e)) return;
                      e.preventDefault();
                      onCreateNew();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold cursor-pointer no-underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    新しい回路を作成
                  </a>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-divider)] border-y border-[var(--border-subtle)]">
                {visibleCircuits.map((doc) => {
                  const isActive = doc.id === activeCircuitId;
                  const isMain = doc.id === mainCircuitId;
                  const isSample = isSampleCircuit(doc.id);
                  const isDuplicated = doc.id === recentlyDuplicatedId;
                  const isDeleting = deletingIds.has(doc.id);
                  const canDelete = !isSample && circuits.length > 1;
                  const circuitHref = getCircuitPath(doc.id);

                  return (
                    <div
                      key={doc.id}
                      data-testid={`circuit-row-${doc.id}`}
                      className={`relative py-2.5 px-2 -mx-2 rounded-lg flex items-center gap-3 transition-colors ${
                        isActive
                          ? 'bg-[var(--surface-elevated)]'
                          : 'hover:bg-[var(--surface-hover)]'
                      } ${isDuplicated ? 'animate-card-duplicate' : ''} ${
                        isDeleting ? 'animate-card-delete' : ''
                      }`}
                    >
                      {/* Clean miniature preview */}
                      <div className="w-16 h-10 rounded-md overflow-hidden border border-[var(--border-subtle)] shrink-0">
                        <CircuitThumbnail
                          circuit={doc}
                          theme={theme}
                          width={96}
                          height={60}
                        />
                      </div>

                      {/* Name & meta */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <a
                            href={circuitHref}
                            title={`${doc.name} (${circuitHref})`}
                            onClick={(e) => {
                              if (isDeleting) {
                                e.preventDefault();
                                return;
                              }
                              if (!isPlainLeftClick(e)) return;
                              e.preventDefault();
                              onLoadCircuit(doc.id);
                              onClose();
                            }}
                            className="text-[13px] font-semibold text-[var(--text-primary)] truncate no-underline focus-visible:outline-none after:content-[''] after:absolute after:inset-0 after:z-0"
                          >
                            {doc.name}
                          </a>
                          {isActive && (
                            <span className="text-[10px] font-semibold text-[var(--text-secondary)] shrink-0">
                              ・編集中
                            </span>
                          )}
                          {isMain && (
                            <Star className="w-3 h-3 text-[var(--signal-high-text)] fill-current shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-[var(--text-muted)] mt-0.5">
                          {doc.nodes.length}部品 · {doc.wires.length}配線
                          {!isSample &&
                            ` · ${formatDate(openedAtMap[doc.id] ?? doc.updatedAt)}`}
                        </div>
                      </div>

                      {/* Quiet secondary actions */}
                      <div
                        className="relative z-10 flex items-center gap-0.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {!isSample && (
                          <button
                            type="button"
                            onClick={() => onSetMainCircuit(isMain ? null : doc.id)}
                            aria-label={isMain ? 'メイン解除' : 'メインに設定'}
                            title={isMain ? 'メイン解除' : 'メインに設定'}
                            className={`h-8 w-8 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                              isMain
                                ? 'text-[var(--signal-high-text)] hover:bg-[var(--surface-panel)]'
                                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-panel)]'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${isMain ? 'fill-current' : ''}`} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDuplicateCircuit(doc.id)}
                          aria-label="複製"
                          title="複製"
                          className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-panel)] transition-colors cursor-pointer"
                        >
                          <CopyPlus className="w-3.5 h-3.5" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() =>
                              setPendingDelete({
                                type: 'trash',
                                id: doc.id,
                                name: doc.name,
                              })
                            }
                            aria-label="ゴミ箱へ移動"
                            title="ゴミ箱へ移動"
                            className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Current Circuit Operations, Checkpoints, Backup & Trash */}
        {tab === 'manage' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {/* Section 1: Active Circuit Name & Checkpoints */}
            <section className="space-y-3">
              <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                {isSampleCircuit(activeCircuitId) ? '表示中のサンプル回路（閲覧専用）' : '編集中の回路'}
              </h3>

              {isSampleCircuit(activeCircuitId) ? (
                <div className="p-3.5 rounded-lg bg-[var(--surface-recessed)] border border-[var(--border-subtle)] space-y-2.5">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    {activeCircuitName}
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                    サンプル回路はいつでも元の状態で動作確認できるよう閲覧専用になっています。自由に改造するにはマイ回路へ複製してください。
                  </p>
                  <button
                    type="button"
                    data-testid="circuits-modal-fork-btn"
                    onClick={() => {
                      if (onForkTemplate) {
                        onForkTemplate();
                      } else {
                        onDuplicateCircuit(activeCircuitId);
                      }
                      onClose();
                    }}
                    className="h-9 px-3.5 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                    <span>マイ回路に複製して編集</span>
                  </button>
                </div>
              ) : (
                <>
                  <form onSubmit={handleRenameSubmit} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      maxLength={80}
                      placeholder="回路名"
                      aria-label="回路名"
                      className="flex-1 h-9 px-3 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--text-secondary)]"
                    />
                    <button
                      type="submit"
                      className="h-9 px-3 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>名前を変更</span>
                    </button>
                  </form>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const base = nameInput.trim() || activeCircuitName;
                        onSaveAsNew(`${base} (コピー)`);
                      }}
                      className="h-9 px-3 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <CopyPlus className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                      <span>別名で複製</span>
                    </button>

                    <button
                      type="button"
                      onClick={onSaveCheckpoint}
                      className="h-9 px-3 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                      <span>復元ポイントを記録</span>
                    </button>
                  </div>
                </>
              )}

              {/* Saved Checkpoints (if any) */}
              {!isSampleCircuit(activeCircuitId) && activeSnapshots.length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                    <History className="w-3 h-3" />
                    <span>復元ポイント ({activeSnapshots.length})</span>
                  </div>
                  <div className="divide-y divide-[var(--border-divider)] border border-[var(--border-subtle)] rounded-lg overflow-hidden">
                    {activeSnapshots.slice(0, 5).map((snap) => (
                      <div
                        key={snap.id}
                        className="px-3 py-2 flex items-center justify-between gap-2 bg-[var(--surface-subtle)]"
                      >
                        <div className="text-[11px] font-mono-tabular text-[var(--text-secondary)]">
                          {formatDate(snap.savedAt)} · {snap.nodes.length}部品 ·{' '}
                          {snap.wires.length}配線
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onRestoreSnapshot(snap.id);
                            onClose();
                          }}
                          className="h-7 px-2.5 rounded-md bg-[var(--surface-panel)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-primary)] flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>復元</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Section 2: Backup & Import */}
            <section className="space-y-2.5 pt-4 border-t border-[var(--border-subtle)]">
              <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                ファイル書き出し・読み込み
              </h3>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileImport}
                className="hidden"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onExportJson(activeCircuitId)}
                  className="h-9 px-3 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <span>この回路を書き出し</span>
                </button>
                <button
                  type="button"
                  onClick={onExportAllJson}
                  className="h-9 px-3 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <span>全回路バックアップ</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 px-3 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <span>JSONを読み込み</span>
                </button>
              </div>
              {importStatus && (
                <p
                  className={`text-xs ${
                    importStatus.type === 'error'
                      ? 'text-[var(--danger-text)]'
                      : 'text-emerald-500'
                  }`}
                >
                  {importStatus.text}
                </p>
              )}
            </section>

            {/* Section 3: Trash */}
            <section className="space-y-2.5 pt-4 border-t border-[var(--border-subtle)]">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                  ゴミ箱 ({trash.length})
                </h3>
              </div>
              {trash.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  削除した回路はありません。
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-divider)] border border-[var(--border-subtle)] rounded-lg overflow-hidden">
                  {trash.map((item) => {
                    const isDeleting = deletingIds.has(item.circuit.id);
                    return (
                      <div
                        key={item.circuit.id}
                        className={`px-3 py-2 flex items-center justify-between gap-2 bg-[var(--surface-subtle)] ${
                          isDeleting ? 'animate-card-delete' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                            {item.circuit.name}
                          </div>
                          <div className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                            削除: {formatDate(item.deletedAt)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onRestoreFromTrash(item.circuit.id)}
                            className="h-7 px-2.5 rounded-md bg-[var(--surface-panel)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
                          >
                            復元
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingDelete({
                                type: 'purge',
                                id: item.circuit.id,
                                name: item.circuit.name,
                              })
                            }
                            className="h-7 px-2 rounded-md text-[11px] font-medium text-[var(--danger-text)] hover:bg-[var(--danger-bg)] cursor-pointer"
                          >
                            完全削除
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      <ConfirmDeleteModal
        isOpen={pendingDelete !== null}
        circuitName={pendingDelete?.name ?? ''}
        title={
          pendingDelete?.type === 'purge'
            ? 'この回路を完全に削除しますか？'
            : 'この回路を削除しますか？'
        }
        description={
          pendingDelete?.type === 'purge'
            ? '完全に削除すると、この回路は元に戻せなくなります。'
            : '削除した回路はゴミ箱へ移動され、管理画面のゴミ箱からいつでも復元できます。'
        }
        confirmLabel={pendingDelete?.type === 'purge' ? '完全に削除' : '削除する'}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
