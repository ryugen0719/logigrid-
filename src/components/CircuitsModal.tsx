import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CopyPlus,
  Download,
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
  TrashedCircuit,
} from '../types/circuit';
import { isSampleCircuitId, sortCircuitsByRecency } from '../utils/storage';

type ManagerTab = 'mine' | 'samples' | 'current' | 'backup';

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
  onImportJson: (jsonText: string) => { ok: boolean; count?: number; error?: string };
}

export function CircuitsModal({
  isOpen,
  circuits,
  trash,
  activeSnapshots,
  storageHealth,
  cloudUser,
  cloudSyncStatus,
  activeCircuitId,
  activeCircuitName,
  openedAtMap,
  mainCircuitId,
  onClose,
  onOpenAccount,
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
}: CircuitsModalProps) {
  const [activeTab, setActiveTab] = useState<ManagerTab>('mine');
  const [searchQuery, setSearchQuery] = useState('');
  const [nameInput, setNameInput] = useState(activeCircuitName);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeCircuit = useMemo(
    () => circuits.find((c) => c.id === activeCircuitId) ?? null,
    [circuits, activeCircuitId],
  );

  const mainCircuit = useMemo(() => {
    if (!mainCircuitId) return null;
    return circuits.find((c) => c.id === mainCircuitId) ?? null;
  }, [circuits, mainCircuitId]);

  const userCircuits = useMemo(() => {
    const mine = circuits.filter((c) => !isSampleCircuitId(c.id));
    return sortCircuitsByRecency(mine, activeCircuitId, openedAtMap);
  }, [circuits, activeCircuitId, openedAtMap]);

  const sampleCircuits = useMemo(() => {
    const samples = circuits.filter((c) => isSampleCircuitId(c.id));
    return sortCircuitsByRecency(samples, activeCircuitId, openedAtMap);
  }, [circuits, activeCircuitId, openedAtMap]);

  const filteredUserCircuits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return userCircuits;
    return userCircuits.filter((item) => item.name.toLowerCase().includes(q));
  }, [userCircuits, searchQuery]);

  const filteredSampleCircuits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sampleCircuits;
    return sampleCircuits.filter((item) => item.name.toLowerCase().includes(q));
  }, [sampleCircuits, searchQuery]);

  if (!isOpen) return null;

  const formatTime = (ts: number) => {
    try {
      return new Intl.DateTimeFormat('ja-JP', {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(ts));
    } catch {
      return '';
    }
  };

  const formatSnapshotTime = (ts: number) => {
    try {
      return new Intl.DateTimeFormat('ja-JP', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date(ts));
    } catch {
      return '';
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportSuccess(null);

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportJson(text);
      if (!res.ok) {
        setImportError(res.error || 'インポートに失敗しました');
      } else if (res.count && res.count > 1) {
        setImportSuccess(`${res.count}件の回路を読み込みました`);
      } else {
        setImportSuccess('回路を読み込みました');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const hasStorageIssue = !storageHealth.localStorageOk;

  const renderCircuitRow = (
    item: CircuitDocument,
    options?: { allowMainPin?: boolean; showSampleDuplicateLabel?: boolean },
  ) => {
    const isActive = item.id === activeCircuitId;
    const isMain = item.id === mainCircuitId;
    const lastOpened = openedAtMap[item.id];
    const displayTime = lastOpened ?? item.updatedAt;
    const timeLabel = lastOpened ? `最終表示 ${formatTime(displayTime)}` : formatTime(displayTime);

    return (
      <div
        key={item.id}
        data-testid={`circuit-row-${item.id}`}
        data-active={isActive ? 'true' : 'false'}
        data-main={isMain ? 'true' : 'false'}
        className={`group px-5 py-3 flex items-center justify-between gap-3 transition-colors ${
          isActive
            ? 'bg-[#1F1F23] border-l-2 border-l-amber-400 pl-[18px]'
            : 'hover:bg-[#1C1C20]'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onLoadCircuit(item.id);
            onClose();
          }}
          className="flex-1 min-w-0 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <span
              className={`text-sm truncate ${
                isActive
                  ? 'font-semibold text-zinc-50'
                  : 'font-medium text-zinc-200 group-hover:text-white'
              }`}
            >
              {item.name}
            </span>
            {isActive && (
              <span className="text-[11px] font-medium text-amber-400 shrink-0">
                編集中
              </span>
            )}
            {isMain && (
              <span className="text-[11px] font-medium text-sky-400 shrink-0">
                メイン
              </span>
            )}
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-zinc-500 font-mono-tabular">
            <span>部品 {item.nodes.length}</span>
            <span aria-hidden="true">·</span>
            <span>配線 {item.wires.length}</span>
            <span aria-hidden="true">·</span>
            <span>{timeLabel}</span>
          </div>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          {options?.allowMainPin && (
            <button
              type="button"
              data-testid={`pin-main-${item.id}`}
              onClick={() => onSetMainCircuit(isMain ? null : item.id)}
              aria-label={
                isMain
                  ? `${item.name} のメイン設定を解除`
                  : `${item.name} をメイン回路に設定`
              }
              title={isMain ? 'メイン設定を解除' : 'メイン回路に設定'}
              className={`h-8 w-8 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                isMain
                  ? 'text-amber-400 hover:bg-[#2A2A30]'
                  : 'text-zinc-500 hover:text-amber-300 hover:bg-[#2A2A30]'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${isMain ? 'fill-amber-400' : ''}`} />
            </button>
          )}
          <button
            type="button"
            onClick={() => onDuplicateCircuit(item.id)}
            aria-label={
              options?.showSampleDuplicateLabel
                ? `${item.name} をマイ回路へ複製`
                : `${item.name} を複製`
            }
            title={
              options?.showSampleDuplicateLabel ? 'マイ回路へ複製' : '複製'
            }
            className="h-8 w-8 rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-100 hover:bg-[#2A2A30] transition-colors cursor-pointer"
          >
            <CopyPlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onExportJson(item.id)}
            aria-label={`${item.name} をJSON書き出し`}
            title="JSON書き出し"
            className="h-8 w-8 rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-100 hover:bg-[#2A2A30] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          {circuits.length > 1 && (
            <button
              type="button"
              onClick={() => onDeleteCircuit(item.id)}
              aria-label={`${item.name} をゴミ箱へ移動`}
              title="ゴミ箱へ移動"
              className="h-8 w-8 rounded-md flex items-center justify-center text-zinc-500 hover:text-red-400 hover:bg-red-500/12 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderSyncFooter = () => (
    <div
      data-testid={!hasStorageIssue ? 'storage-health-banner' : undefined}
      className="px-5 py-2.5 border-t border-[#27272A] bg-[#141417] flex items-center justify-between gap-3 text-[11px] shrink-0"
    >
      <span className="text-zinc-400 truncate">
        {cloudUser
          ? `${cloudUser.displayName || cloudUser.email} に${
              cloudSyncStatus === 'syncing' ? '同期中' : '自動同期済み'
            }`
          : 'この端末に自動保存中 · ログインすると他端末と同期できます'}
      </span>
      <button
        type="button"
        onClick={() => {
          onClose();
          onOpenAccount();
        }}
        className="text-zinc-200 hover:text-white font-medium whitespace-nowrap shrink-0 underline underline-offset-2 decoration-zinc-600 hover:decoration-zinc-300 cursor-pointer"
      >
        {cloudUser ? '同期設定' : 'ログイン'}
      </button>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="circuits-modal-title"
      onClick={onClose}
      data-testid="circuits-modal"
    >
      <div
        className="w-full sm:max-w-xl h-[86vh] sm:h-[640px] max-h-[88vh] surface-floating border border-[#27272A] rounded-t-2xl sm:rounded-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Tier 1: Modal Header + Single Primary CTA */}
        <div className="px-5 py-3.5 border-b border-[#27272A] flex items-center justify-between gap-3 shrink-0">
          <h2
            id="circuits-modal-title"
            className="text-[15px] font-semibold text-zinc-100 tracking-tight"
          >
            回路の管理
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="create-new-circuit-btn"
              onClick={() => {
                onCreateNew();
                onClose();
              }}
              className="h-8 px-3 rounded-md bg-[#F4F4F5] hover:bg-white text-xs font-semibold text-zinc-950 flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新規回路</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="閉じる"
              className="h-8 w-8 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-[#232327] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Storage Error Alert (Only surfaced prominently if write fails) */}
        {hasStorageIssue && (
          <div
            data-testid="storage-health-banner"
            className="px-5 py-2.5 bg-red-500/12 border-b border-red-500/30 flex items-center gap-2.5 text-xs text-red-200 shrink-0"
          >
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span className="leading-snug">
              {storageHealth.errorMessage || '保存領域への書き込みに失敗しました。'}
            </span>
          </div>
        )}

        {/* Tier 2: Clear Separation — マイ回路 (Main/Personal) vs サンプル (Others) vs 編集中 vs バックアップ */}
        <div
          role="tablist"
          aria-label="回路管理メニュー"
          className="px-5 border-b border-[#27272A] flex items-center gap-5 shrink-0 bg-[#151518] overflow-x-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'mine'}
            data-testid="circuits-tab-mine"
            onClick={() => {
              setActiveTab('mine');
              setSearchQuery('');
            }}
            className={`py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'mine'
                ? 'border-zinc-100 text-zinc-100'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            マイ回路
            <span className="ml-1.5 text-[11px] font-mono-tabular text-zinc-500">
              {userCircuits.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'samples'}
            data-testid="circuits-tab-samples"
            onClick={() => {
              setActiveTab('samples');
              setSearchQuery('');
            }}
            className={`py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'samples'
                ? 'border-zinc-100 text-zinc-100'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            サンプル
            <span className="ml-1.5 text-[11px] font-mono-tabular text-zinc-500">
              {sampleCircuits.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'current'}
            data-testid="circuits-tab-current"
            onClick={() => setActiveTab('current')}
            className={`py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'current'
                ? 'border-zinc-100 text-zinc-100'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            編集中の回路
            {activeSnapshots.length > 0 && (
              <span className="ml-1.5 text-[11px] font-mono-tabular text-zinc-500">
                {activeSnapshots.length}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'backup'}
            data-testid="circuits-tab-backup"
            onClick={() => setActiveTab('backup')}
            className={`py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'backup'
                ? 'border-zinc-100 text-zinc-100'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            書き出し・ゴミ箱
            {trash.length > 0 && (
              <span className="ml-1.5 text-[11px] font-mono-tabular text-zinc-500">
                {trash.length}
              </span>
            )}
          </button>
        </div>

        {/* Hidden JSON file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* TAB 1: Main & Personal Circuits (Primary Prominent Location) */}
        {activeTab === 'mine' && (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Prominent Main Circuit Slot (if pinned) */}
            {mainCircuit && (
              <div
                data-testid="main-circuit-spotlight"
                className="px-5 py-3 border-b border-[#27272A] bg-[#18181C] flex items-center justify-between gap-3 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => {
                    onLoadCircuit(mainCircuit.id);
                    onClose();
                  }}
                  className="flex-1 min-w-0 text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-400">
                    <Star className="w-3 h-3 fill-amber-400 shrink-0" />
                    <span>メイン回路</span>
                    {mainCircuit.id === activeCircuitId && (
                      <span className="text-zinc-400 font-normal">· 現在開いています</span>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-zinc-50 group-hover:text-white truncate mt-0.5">
                    {mainCircuit.name}
                  </div>
                  <div className="text-[11px] text-zinc-500 font-mono-tabular mt-0.5">
                    部品 {mainCircuit.nodes.length} · 配線 {mainCircuit.wires.length}
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  {mainCircuit.id !== activeCircuitId && (
                    <button
                      type="button"
                      onClick={() => {
                        onLoadCircuit(mainCircuit.id);
                        onClose();
                      }}
                      className="h-7 px-3 rounded-md bg-[#F4F4F5] hover:bg-white text-xs font-semibold text-zinc-950 transition-colors cursor-pointer"
                    >
                      開く
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSetMainCircuit(null)}
                    aria-label="メイン設定を解除"
                    title="メイン設定を解除"
                    className="h-7 w-7 rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-200 hover:bg-[#26262C] transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* If currently editing a sample circuit, keep it visible at #1 with 1-click copy to マイ回路 */}
            {activeCircuit && isSampleCircuitId(activeCircuit.id) && (
              <div
                data-testid="active-sample-banner"
                className="px-5 py-2.5 border-b border-[#27272A] bg-[#1F1F23] border-l-2 border-l-amber-400 pl-[18px] flex items-center justify-between gap-3 shrink-0"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-amber-400 shrink-0">
                      現在編集中
                    </span>
                    <span className="text-[11px] text-zinc-500 shrink-0">サンプル</span>
                  </div>
                  <div className="text-xs font-semibold text-zinc-100 truncate mt-0.5">
                    {activeCircuit.name}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDuplicateCircuit(activeCircuit.id)}
                  className="h-7 px-2.5 rounded-md bg-[#2A2A30] hover:bg-[#34343C] text-[11px] font-medium text-zinc-100 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  マイ回路へ複製
                </button>
              </div>
            )}

            {/* Search bar when user has circuits */}
            {userCircuits.length > 0 && (
              <div className="px-5 py-2.5 border-b border-[#27272A] flex items-center justify-between gap-3 shrink-0">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="マイ回路を検索..."
                    aria-label="マイ回路を検索"
                    className="w-full h-8 pl-8 pr-3 rounded-md bg-[#121215] border border-[#27272A] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                  />
                </div>
                <span className="text-[11px] text-zinc-500 whitespace-nowrap shrink-0">
                  最近開いた順
                </span>
              </div>
            )}

            {/* User Circuits List (Active #1, then most recently opened) */}
            <div
              data-testid="mine-circuit-list"
              className="flex-1 overflow-y-auto divide-y divide-[#232327]"
            >
              {userCircuits.length === 0 ? (
                <div className="px-6 py-12 text-center space-y-3">
                  <p className="text-sm font-medium text-zinc-200">
                    まだマイ回路がありません
                  </p>
                  <p className="text-xs text-zinc-500 leading-relaxed max-w-xs mx-auto">
                    新しく回路を作成するか、サンプル回路を複製して自分専用の回路として保存できます。よく使う回路は★でメインに固定できます。
                  </p>
                  <div className="pt-1 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onCreateNew();
                        onClose();
                      }}
                      className="h-8 px-3.5 rounded-md bg-[#F4F4F5] hover:bg-white text-xs font-semibold text-zinc-950 transition-colors cursor-pointer"
                    >
                      新規回路を作成
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('samples')}
                      className="h-8 px-3.5 rounded-md bg-[#232327] hover:bg-[#2C2C32] border border-[#323238] text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
                    >
                      サンプルを見る
                    </button>
                  </div>
                </div>
              ) : filteredUserCircuits.length === 0 ? (
                <div className="px-5 py-12 text-center text-xs text-zinc-500">
                  該当するマイ回路がありません
                </div>
              ) : (
                filteredUserCircuits.map((item) =>
                  renderCircuitRow(item, { allowMainPin: true }),
                )
              )}
            </div>

            {renderSyncFooter()}
          </div>
        )}

        {/* TAB 2: Sample Circuits (Separate Dedicated Place) */}
        {activeTab === 'samples' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="px-5 py-2.5 border-b border-[#27272A] flex items-center justify-between gap-3 shrink-0">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="サンプル回路を検索..."
                  aria-label="サンプル回路を検索"
                  className="w-full h-8 pl-8 pr-3 rounded-md bg-[#121215] border border-[#27272A] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                />
              </div>
              <span className="text-[11px] text-zinc-500 whitespace-nowrap shrink-0">
                最近開いた順
              </span>
            </div>

            <div
              data-testid="sample-circuit-list"
              className="flex-1 overflow-y-auto divide-y divide-[#232327]"
            >
              {filteredSampleCircuits.length === 0 ? (
                <div className="px-5 py-12 text-center text-xs text-zinc-500">
                  該当するサンプル回路がありません
                </div>
              ) : (
                filteredSampleCircuits.map((item) =>
                  renderCircuitRow(item, {
                    allowMainPin: false,
                    showSampleDuplicateLabel: true,
                  }),
                )
              )}
            </div>

            {renderSyncFooter()}
          </div>
        )}

        {/* TAB 3: Active Circuit Settings & Restore Checkpoints */}
        {activeTab === 'current' && (
          <div className="flex-1 overflow-y-auto divide-y divide-[#27272A]">
            <section className="px-5 py-4 space-y-3">
              <div>
                <h3 className="text-xs font-semibold text-zinc-200">
                  回路名の変更・別名保存
                </h3>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  現在開いている「{activeCircuitName}」の名前を変更するか、複製して別名で保存します。
                </p>
              </div>
              <input
                id="circuit-name-input"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const trimmed = nameInput.trim();
                    if (trimmed) onRenameActive(trimmed);
                  }
                }}
                placeholder="回路名を入力"
                className="w-full h-9 px-3 rounded-md bg-[#121215] border border-[#2E2E33] text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = nameInput.trim();
                    if (trimmed) onRenameActive(trimmed);
                  }}
                  className="h-8 px-3.5 rounded-md bg-[#F4F4F5] hover:bg-white text-xs font-semibold text-zinc-950 transition-colors whitespace-nowrap cursor-pointer"
                >
                  名前を更新
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const trimmed =
                      nameInput.trim() || `${activeCircuitName} のコピー`;
                    onSaveAsNew(trimmed);
                  }}
                  className="h-8 px-3.5 rounded-md bg-[#232327] hover:bg-[#2C2C32] border border-[#323238] text-xs font-medium text-zinc-200 transition-colors whitespace-nowrap cursor-pointer"
                >
                  別名で複製保存
                </button>
              </div>
            </section>

            {/* Restore Points (Checkpoints) */}
            <section className="px-5 py-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold text-zinc-200">
                    復元ポイント（保存履歴）
                  </h3>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    大きな変更の前に記録しておくと、いつでもその時点へ戻せます。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onSaveCheckpoint}
                  className="h-8 px-3 rounded-md bg-[#232327] hover:bg-[#2C2C32] border border-[#323238] text-xs font-medium text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  + いまの状態を記録
                </button>
              </div>

              {activeSnapshots.length === 0 ? (
                <p className="text-xs text-zinc-500 py-4">
                  まだ記録された復元ポイントはありません。
                </p>
              ) : (
                <div
                  data-testid="checkpoint-list"
                  className="divide-y divide-[#232327] border-t border-[#232327]"
                >
                  {activeSnapshots.map((snap, idx) => (
                    <div
                      key={snap.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex items-center gap-2 text-xs text-zinc-300 font-mono-tabular">
                        <span>{formatSnapshotTime(snap.savedAt)}</span>
                        <span className="text-zinc-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-zinc-400">
                          部品 {snap.nodeCount} · 配線 {snap.wireCount}
                        </span>
                        {idx === 0 && (
                          <span className="text-[11px] text-amber-400 font-sans font-medium">
                            最新
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onRestoreSnapshot(snap.id);
                          onClose();
                        }}
                        className="h-7 px-2.5 rounded-md bg-[#232327] hover:bg-[#2E2E34] text-xs font-medium text-zinc-200 flex items-center gap-1 transition-colors shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3 text-zinc-400" />
                        <span>戻す</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 4: Backup, Import & Trash (Tertiary Actions) */}
        {activeTab === 'backup' && (
          <div className="flex-1 overflow-y-auto divide-y divide-[#27272A]">
            <section className="px-5 py-4 space-y-2">
              <h3 className="text-xs font-semibold text-zinc-200">
                ファイルの書き出し・読み込み
              </h3>

              <div className="divide-y divide-[#232327]">
                <button
                  type="button"
                  onClick={() => onExportJson(activeCircuitId)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:text-white group cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-zinc-200 group-hover:text-white">
                      編集中の回路を書き出す (.json)
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-0.5 truncate">
                      {activeCircuitName}
                    </div>
                  </div>
                  <Download className="w-4 h-4 text-zinc-500 group-hover:text-zinc-200 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={onExportAllJson}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:text-white group cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-zinc-200 group-hover:text-white">
                      すべての回路をまとめてバックアップ (.json)
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">
                      全 {circuits.length} 件の回路を1ファイルに保存します
                    </div>
                  </div>
                  <Archive className="w-4 h-4 text-zinc-500 group-hover:text-zinc-200 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:text-white group cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-zinc-200 group-hover:text-white">
                      JSONファイルから読み込む
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">
                      書き出した単体ファイルまたは一括バックアップを取り込みます
                    </div>
                  </div>
                  <Upload className="w-4 h-4 text-zinc-500 group-hover:text-zinc-200 shrink-0" />
                </button>
              </div>

              {importError && (
                <p className="text-xs text-red-300 bg-red-500/12 border border-red-500/30 rounded-md px-3 py-2">
                  {importError}
                </p>
              )}
              {importSuccess && (
                <p className="text-xs text-amber-200 bg-amber-500/12 border border-amber-500/30 rounded-md px-3 py-2">
                  {importSuccess}
                </p>
              )}
            </section>

            {/* Trash Section */}
            <section className="px-5 py-4 space-y-2.5" data-testid="trash-section">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-200">
                  ゴミ箱
                </h3>
                <span className="text-[11px] font-mono-tabular text-zinc-500">
                  {trash.length}件
                </span>
              </div>

              {trash.length === 0 ? (
                <p className="text-xs text-zinc-500 py-2">
                  削除された回路はありません。
                </p>
              ) : (
                <div className="divide-y divide-[#232327] border-t border-[#232327]">
                  {trash.map((entry) => (
                    <div
                      key={entry.circuit.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-zinc-200 truncate">
                          {entry.circuit.name}
                        </p>
                        <p className="text-[11px] text-zinc-500 font-mono-tabular mt-0.5">
                          部品 {entry.circuit.nodes.length} · 配線{' '}
                          {entry.circuit.wires.length} · 削除{' '}
                          {formatTime(entry.deletedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRestoreFromTrash(entry.circuit.id)}
                          aria-label={`${entry.circuit.name} を復元`}
                          className="h-7 px-2.5 rounded-md bg-[#232327] hover:bg-[#2E2E34] text-xs font-medium text-zinc-100 flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3 text-zinc-400" />
                          <span>復元</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onPurgeFromTrash(entry.circuit.id)}
                          aria-label={`${entry.circuit.name} を完全に削除`}
                          title="完全に削除"
                          className="h-7 w-7 rounded-md flex items-center justify-center text-zinc-500 hover:text-red-400 hover:bg-red-500/12 transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
