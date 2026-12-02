import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CopyPlus,
  Download,
  FilePlus2,
  FolderOpen,
  History,
  RotateCcw,
  ShieldCheck,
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
  onClose: () => void;
  onOpenAccount: () => void;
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
  onClose,
  onOpenAccount,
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
  const [nameInput, setNameInput] = useState(activeCircuitName);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
        setImportSuccess(`${res.count}件の回路を一括インポートしました`);
      } else {
        setImportSuccess('回路をインポートしました');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const hasStorageIssue = !storageHealth.localStorageOk;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="circuits-modal-title"
      onClick={onClose}
      data-testid="circuits-modal"
    >
      <div
        className="w-full sm:max-w-xl max-h-[88vh] panel-glass border border-[#28364C] rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#1E293B] flex items-center justify-between gap-4 shrink-0">
          <h2 id="circuits-modal-title" className="text-base font-bold text-slate-100">
            回路の管理と保存
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Storage & Cloud Sync Status */}
          <div
            data-testid="storage-health-banner"
            className={`rounded-xl px-3.5 py-2.5 border flex items-start justify-between gap-3 text-xs ${
              hasStorageIssue
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                : 'bg-emerald-500/8 border-emerald-500/25 text-emerald-200/90'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {hasStorageIssue ? (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 leading-relaxed">
                {hasStorageIssue ? (
                  <p>{storageHealth.errorMessage || '保存領域への書き込みに失敗しました。'}</p>
                ) : cloudUser ? (
                  <p>
                    {cloudUser.displayName || cloudUser.email} に自動同期中（
                    {cloudSyncStatus === 'syncing' ? '同期中' : 'クラウド同期済み'}
                    ・端末バックアップ有効）
                  </p>
                ) : (
                  <p>
                    編集内容は端末内に自動保存されています。Googleログインで複数端末と同期できます。
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAccount();
              }}
              className="shrink-0 px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/14 text-[11px] font-semibold text-sky-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              {cloudUser ? '同期設定' : 'ログイン'}
            </button>
          </div>

          {/* Active Circuit Rename / Save As */}
          <div className="space-y-2.5">
            <label
              htmlFor="circuit-name-input"
              className="block text-xs font-medium text-slate-400"
            >
              編集中の回路名
            </label>
            <div className="flex flex-wrap sm:flex-nowrap gap-2">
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
                className="flex-1 min-w-[180px] min-h-[42px] px-3 rounded-xl bg-[#0B0E14] border border-white/12 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
              <button
                type="button"
                onClick={() => {
                  const trimmed = nameInput.trim();
                  if (trimmed) onRenameActive(trimmed);
                }}
                className="min-h-[42px] px-3.5 rounded-xl bg-white/8 hover:bg-white/12 text-xs font-semibold text-slate-100 transition-colors whitespace-nowrap"
              >
                名前を更新
              </button>
              <button
                type="button"
                onClick={() => {
                  const trimmed = nameInput.trim() || `${activeCircuitName} のコピー`;
                  onSaveAsNew(trimmed);
                }}
                className="min-h-[42px] px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition-colors whitespace-nowrap"
              >
                別名で保存
              </button>
            </div>
          </div>

          {/* Quick Actions: New / Export Single / Export All / Import */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onCreateNew();
                onClose();
              }}
              className="min-h-[42px] px-3 rounded-xl bg-[#1A2130] hover:bg-[#232C3F] border border-white/10 text-xs font-medium text-slate-200 flex items-center justify-center sm:justify-start gap-2 transition-colors whitespace-nowrap"
            >
              <FilePlus2 className="w-4 h-4 text-sky-400 shrink-0" />
              <span>新規回路を作成</span>
            </button>

            <button
              type="button"
              onClick={() => onExportJson(activeCircuitId)}
              className="min-h-[42px] px-3 rounded-xl bg-[#1A2130] hover:bg-[#232C3F] border border-white/10 text-xs font-medium text-slate-200 flex items-center justify-center sm:justify-start gap-2 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>JSON書き出し</span>
            </button>

            <button
              type="button"
              onClick={onExportAllJson}
              className="min-h-[42px] px-3 rounded-xl bg-[#1A2130] hover:bg-[#232C3F] border border-white/10 text-xs font-medium text-slate-200 flex items-center justify-center sm:justify-start gap-2 transition-colors whitespace-nowrap"
            >
              <Archive className="w-4 h-4 text-violet-400 shrink-0" />
              <span>全回路バックアップ</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[42px] px-3 rounded-xl bg-[#1A2130] hover:bg-[#232C3F] border border-white/10 text-xs font-medium text-slate-200 flex items-center justify-center sm:justify-start gap-2 transition-colors whitespace-nowrap"
            >
              <Upload className="w-4 h-4 text-amber-400 shrink-0" />
              <span>JSONインポート</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {importError && (
            <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
              {importError}
            </p>
          )}
          {importSuccess && (
            <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2">
              {importSuccess}
            </p>
          )}

          {/* Checkpoint History for Active Circuit */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-slate-400" />
                <span>保存履歴（この回路の復元ポイント）</span>
              </h3>
              <button
                type="button"
                onClick={onSaveCheckpoint}
                className="min-h-[32px] px-2.5 rounded-lg bg-white/6 hover:bg-white/12 text-[11px] font-semibold text-sky-300 transition-colors whitespace-nowrap"
              >
                + いまの履歴を記録
              </button>
            </div>
            {activeSnapshots.length === 0 ? (
              <p className="text-[11px] text-slate-500 px-3 py-2.5 rounded-xl bg-[#0B0E14]/40 border border-white/6">
                上部の「保存済み」ボタンまたは「+ いまの履歴を記録」を押すと、いつでも戻せる復元ポイントが残ります。
              </p>
            ) : (
              <div
                data-testid="checkpoint-list"
                className="divide-y divide-white/8 border border-white/10 rounded-xl bg-[#0B0E14]/50 overflow-hidden"
              >
                {activeSnapshots.map((snap, idx) => (
                  <div
                    key={snap.id}
                    className="px-3.5 py-2 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex items-center gap-2 text-xs text-slate-300 font-mono-tabular">
                      <span className="text-slate-400">
                        {formatSnapshotTime(snap.savedAt)}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span>
                        部品 {snap.nodeCount} / 配線 {snap.wireCount}
                      </span>
                      {idx === 0 && (
                        <span className="text-[10px] text-emerald-400 font-sans">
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
                      className="min-h-[34px] px-2.5 rounded-lg bg-white/6 hover:bg-sky-500/20 text-[11px] font-semibold text-slate-200 hover:text-sky-200 flex items-center gap-1 transition-colors shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>戻す</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Saved Circuits List */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-400">
              保存済みの回路 ({circuits.length})
            </h3>
            <div className="divide-y divide-white/8 border border-white/10 rounded-2xl bg-[#0B0E14]/60 overflow-hidden">
              {circuits.map((item) => {
                const isActive = item.id === activeCircuitId;
                return (
                  <div
                    key={item.id}
                    className={`p-3 sm:px-4 flex items-center justify-between gap-3 ${
                      isActive ? 'bg-sky-500/8' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onLoadCircuit(item.id);
                        onClose();
                      }}
                      className="flex-1 min-w-0 text-left py-1 group"
                    >
                      <div className="flex items-center gap-2">
                        <FolderOpen
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-sky-400' : 'text-slate-500 group-hover:text-slate-300'
                          }`}
                        />
                        <span className="text-sm font-semibold text-slate-100 truncate">
                          {item.name}
                        </span>
                        {isActive && (
                          <span className="text-[11px] font-medium text-sky-400 shrink-0">
                            編集中
                          </span>
                        )}
                      </div>
                      <div className="mt-1 pl-6 flex items-center gap-2 text-xs text-slate-500 font-mono-tabular">
                        <span>部品 {item.nodes.length}</span>
                        <span aria-hidden="true">·</span>
                        <span>配線 {item.wires.length}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTime(item.updatedAt)}</span>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onDuplicateCircuit(item.id)}
                        aria-label={`${item.name} を複製`}
                        title="複製"
                        className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/8 transition-colors"
                      >
                        <CopyPlus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onExportJson(item.id)}
                        aria-label={`${item.name} をJSON書き出し`}
                        title="JSONエクスポート"
                        className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/8 transition-colors"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      {circuits.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteCircuit(item.id)}
                          aria-label={`${item.name} をゴミ箱へ移動`}
                          title="ゴミ箱へ移動"
                          className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-300 hover:bg-rose-500/12 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Trash (Soft-deleted circuits for safe recovery) */}
          {trash.length > 0 && (
            <div className="space-y-2" data-testid="trash-section">
              <h3 className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                <Trash2 className="w-3.5 h-3.5 text-slate-400" />
                <span>最近削除した回路（ゴミ箱・復元可能）({trash.length})</span>
              </h3>
              <div className="divide-y divide-white/8 border border-white/10 rounded-2xl bg-[#0B0E14]/40 overflow-hidden">
                {trash.map((entry) => (
                  <div
                    key={entry.circuit.id}
                    className="p-3 sm:px-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-300 truncate">
                        {entry.circuit.name}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono-tabular mt-0.5">
                        部品 {entry.circuit.nodes.length} · 配線{' '}
                        {entry.circuit.wires.length} · 削除 {formatTime(entry.deletedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRestoreFromTrash(entry.circuit.id)}
                        aria-label={`${entry.circuit.name} を復元`}
                        className="min-h-[36px] px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-semibold text-emerald-300 flex items-center gap-1 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>復元</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onPurgeFromTrash(entry.circuit.id)}
                        aria-label={`${entry.circuit.name} を完全に削除`}
                        title="完全に削除"
                        className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-300 hover:bg-rose-500/12 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
