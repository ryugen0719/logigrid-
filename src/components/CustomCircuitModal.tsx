import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Box,
  X,
} from 'lucide-react';
import type {
  CircuitState,
  CustomBlockLibraryItem,
  ThemeMode,
} from '../types/circuit';
import type {
  CustomBlockBundlePreview,
  CustomPinConfigOverride,
} from '../utils/circuitOps';
import {
  CUSTOM_IC_LIMITS,
  validateCustomBlockCandidate,
  type CustomBlockValidationResult,
} from '../utils/customBlockValidation';
import { CANVAS_THEMES, ROLE_CATEGORY_META } from '../utils/theme';
import { GateSymbol } from './GateSymbol';

export interface CustomCircuitModalSubmit {
  title: string;
  memo: string;
  saveToLibrary: boolean;
  inputOverrides: CustomPinConfigOverride[];
  outputOverrides: CustomPinConfigOverride[];
}

interface CustomCircuitModalProps {
  open: boolean;
  preview: CustomBlockBundlePreview | null;
  sourceState?: CircuitState;
  selectedNodeIds?: Set<string>;
  customLibrary?: CustomBlockLibraryItem[];
  editingLibraryId?: string;
  theme: ThemeMode;
  onClose: () => void;
  onConfirm: (result: CustomCircuitModalSubmit) => void;
}

export function CustomCircuitModal({
  open,
  preview,
  sourceState,
  selectedNodeIds,
  customLibrary = [],
  editingLibraryId,
  theme,
  onClose,
  onConfirm,
}: CustomCircuitModalProps) {
  const [title, setTitle] = useState('');
  const [memo, setMemo] = useState('');
  const [saveToLibrary, setSaveToLibrary] = useState(true);
  const [inputs, setInputs] = useState<CustomPinConfigOverride[]>([]);
  const [outputs, setOutputs] = useState<CustomPinConfigOverride[]>([]);

  useEffect(() => {
    if (!open || !preview) return;
    setTitle(preview.title === '機能ブロック' ? 'オリジナル回路' : preview.title);
    setMemo(preview.memo);
    setSaveToLibrary(true);
    setInputs(preview.inputs.map((p) => ({ ...p })));
    setOutputs(preview.outputs.map((p) => ({ ...p })));
  }, [open, preview]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const validation: CustomBlockValidationResult = useMemo(() => {
    if (!open || !preview) {
      return { canCreate: true, errors: [], warnings: [] };
    }
    if (sourceState && selectedNodeIds) {
      return validateCustomBlockCandidate({
        state: sourceState,
        selectedNodeIds,
        customLibrary,
        editingLibraryId,
        inputOverrides: inputs.length > 0 ? inputs : undefined,
        outputOverrides: outputs.length > 0 ? outputs : undefined,
        title,
      });
    }
    const errors = [];
    const trimmed = title.trim();
    if (!trimmed) {
      errors.push({
        code: 'INVALID_TITLE' as const,
        severity: 'error' as const,
        message: 'カスタムICの名前を入力してください（1〜48文字）。',
      });
    }
    if (outputs.length === 0) {
      errors.push({
        code: 'NO_OUTPUT_PINS' as const,
        severity: 'error' as const,
        message: '外部出力ピンが0本のためカスタムICにできません。',
      });
    }
    return { canCreate: errors.length === 0, errors, warnings: [] };
  }, [
    open,
    preview,
    sourceState,
    selectedNodeIds,
    customLibrary,
    editingLibraryId,
    inputs,
    outputs,
    title,
  ]);

  if (!open || !preview) return null;

  const customToken = CANVAS_THEMES[theme].categoryColors.custom;

  const moveItem = (
    list: CustomPinConfigOverride[],
    idx: number,
    delta: -1 | 1,
  ): CustomPinConfigOverride[] => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= list.length) return list;
    const copy = [...list];
    const [removed] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, removed);
    return copy;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validation.canCreate) return;
    onConfirm({
      title: title.trim().slice(0, CUSTOM_IC_LIMITS.MAX_TITLE_LENGTH) || 'オリジナル回路',
      memo: memo.trim().slice(0, CUSTOM_IC_LIMITS.MAX_MEMO_LENGTH),
      saveToLibrary,
      inputOverrides: inputs,
      outputOverrides: outputs,
    });
  };

  const previewRows = Math.max(2, inputs.length, outputs.length);
  const previewHeight = Math.max(88, 36 + previewRows * 26);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center pt-[calc(1rem+var(--safe-top))] pb-[calc(1rem+var(--safe-bottom))] pl-[calc(1rem+var(--safe-left))] pr-[calc(1rem+var(--safe-right))] bg-[var(--scrim)] animate-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-circuit-modal-title"
      data-testid="custom-circuit-modal"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg surface-floating border border-[var(--border-strong)] rounded-xl overflow-hidden flex flex-col max-h-[calc(100dvh-2rem-var(--safe-top)-var(--safe-bottom))] animate-modal-panel"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: ROLE_CATEGORY_META.custom.hex }}
            >
              <Box className="w-4 h-4 text-white" />
            </span>
            <div className="min-w-0">
              <h2
                id="custom-circuit-modal-title"
                className="text-sm font-bold text-[var(--text-primary)] truncate"
              >
                オリジナル回路を作成
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                選択した {preview.internalNodeCount} 部品を1つの再利用可能なICブロックにまとめます
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Validation Errors (blocking) */}
          {validation.errors.length > 0 && (
            <div
              data-testid="custom-modal-errors"
              className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 space-y-1.5"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--danger-text)]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>このままではカスタムICを作成できません</span>
              </div>
              <ul className="space-y-1 pl-5 list-disc text-[11px] leading-relaxed text-[var(--danger-text)]">
                {validation.errors.map((err, i) => (
                  <li key={`${err.code}-${i}`}>{err.message}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Validation Warnings (non-blocking) */}
          {validation.warnings.length > 0 && (
            <div
              data-testid="custom-modal-warnings"
              className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 space-y-1.5"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#B45309] dark:text-[#FBBF24]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>確認しておくと安心なポイント（このまま作成可能）</span>
              </div>
              <ul className="space-y-1 pl-5 list-disc text-[11px] leading-relaxed text-[#92400E] dark:text-[#FDE68A]">
                {validation.warnings.map((warn, i) => (
                  <li key={`${warn.code}-${i}`}>{warn.message}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Live #E45D91 Block Preview */}
          <div className="rounded-lg bg-[var(--surface-canvas)] border border-[var(--border-subtle)] p-4 flex items-center justify-center">
            <svg
              width={220}
              height={previewHeight + 16}
              viewBox={`0 0 220 ${previewHeight + 16}`}
              className="overflow-visible"
              aria-hidden="true"
            >
              <g transform="translate(26, 8)">
                <rect
                  x={0}
                  y={0}
                  width={168}
                  height={previewHeight}
                  rx={10}
                  fill={customToken.blockFill}
                  stroke={customToken.blockBorder}
                  strokeWidth={1.5}
                />
                <line
                  x1={10}
                  y1={24}
                  x2={158}
                  y2={24}
                  stroke={customToken.blockDivider}
                  strokeWidth={1}
                />
                <text
                  x={12}
                  y={16}
                  fill={customToken.blockText}
                  fontSize="10.5"
                  fontWeight="700"
                >
                  {(title.trim() || 'オリジナル回路').slice(0, 12)}
                </text>
                <text
                  x={156}
                  y={16}
                  textAnchor="end"
                  fill={customToken.blockSubText}
                  fontSize="8.5"
                  fontWeight="700"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  IC·{preview.internalNodeCount}
                </text>
                <g
                  transform={`translate(68, ${Math.max(34, (previewHeight + 24 - 20) / 2)})`}
                >
                  <GateSymbol
                    type="CUSTOM"
                    width={32}
                    height={20}
                    strokeColor={customToken.blockIconStroke}
                  />
                </g>

                {inputs.map((inp, idx) => {
                  const dy =
                    inputs.length === 1
                      ? (previewHeight + 24) / 2
                      : 38 + ((previewHeight - 52) * idx) / (inputs.length - 1);
                  return (
                    <g key={inp.originalPortId} transform={`translate(0, ${dy})`}>
                      <circle
                        r={5.5}
                        fill={CANVAS_THEMES[theme].canvasBg}
                        stroke={customToken.blockBorder}
                        strokeWidth={1.8}
                      />
                      <text
                        x={10}
                        y={3.5}
                        fill={customToken.blockPortLabel}
                        fontSize="9.5"
                        fontWeight="700"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {(inp.label || `IN${idx + 1}`).slice(0, 6)}
                      </text>
                    </g>
                  );
                })}

                {outputs.map((outp, idx) => {
                  const dy =
                    outputs.length === 1
                      ? (previewHeight + 24) / 2
                      : 38 + ((previewHeight - 52) * idx) / (outputs.length - 1);
                  return (
                    <g key={outp.originalPortId} transform={`translate(168, ${dy})`}>
                      <circle
                        r={5.5}
                        fill="#FFFFFF"
                        stroke={customToken.blockBorder}
                        strokeWidth={1.8}
                      />
                      <text
                        x={-10}
                        y={3.5}
                        textAnchor="end"
                        fill={customToken.blockPortLabel}
                        fontSize="9.5"
                        fontWeight="700"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {(outp.label || `OUT${idx + 1}`).slice(0, 6)}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>

          {/* Name & Memo */}
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="custom-circuit-name"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  回路名
                </label>
                <span className="text-[10.5px] font-mono-tabular text-[var(--text-muted)]">
                  {title.trim().length}/{CUSTOM_IC_LIMITS.MAX_TITLE_LENGTH}
                </span>
              </div>
              <input
                id="custom-circuit-name"
                type="text"
                autoFocus
                data-testid="custom-modal-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={CUSTOM_IC_LIMITS.MAX_TITLE_LENGTH}
                placeholder="例: 半加算器, 2bit比較器"
                className="w-full h-9 px-3 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--brand-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="custom-circuit-memo"
                className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
              >
                説明メモ（任意）
              </label>
              <input
                id="custom-circuit-memo"
                type="text"
                data-testid="custom-modal-memo-input"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                maxLength={CUSTOM_IC_LIMITS.MAX_MEMO_LENGTH}
                placeholder="役割や入出力の仕様メモ"
                className="w-full h-9 px-3 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--brand-primary)]"
              />
            </div>
          </div>

          {/* External Pin Configuration */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Input Pins */}
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-recessed)] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: ROLE_CATEGORY_META.input.hex }}
                  />
                  外部入力ピン
                </span>
                <span className="text-[10.5px] font-mono-tabular text-[var(--text-muted)]">
                  {inputs.length}本
                </span>
              </div>

              {inputs.length === 0 ? (
                <p className="text-[11px] text-[var(--text-muted)] py-1">
                  外部入力なし
                </p>
              ) : (
                <div className="space-y-1.5">
                  {inputs.map((inp, idx) => (
                    <div key={inp.originalPortId} className="flex items-center gap-1">
                      <span className="text-[10px] font-mono-tabular text-[var(--text-muted)] w-6 shrink-0">
                        in{idx}
                      </span>
                      <input
                        type="text"
                        data-testid={`custom-modal-in-label-${idx}`}
                        value={inp.label}
                        maxLength={6}
                        aria-label={`入力ピン${idx + 1}の名前`}
                        onChange={(e) => {
                          const val = e.target.value;
                          setInputs((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, label: val } : item,
                            ),
                          );
                        }}
                        className="flex-1 min-w-0 h-7 px-2 rounded bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs font-mono-tabular font-semibold text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-primary)]"
                      />
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => setInputs((prev) => moveItem(prev, idx, -1))}
                        aria-label={`入力ピン${idx + 1}を上に移動`}
                        className="h-7 w-6 rounded flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === inputs.length - 1}
                        onClick={() => setInputs((prev) => moveItem(prev, idx, 1))}
                        aria-label={`入力ピン${idx + 1}を下に移動`}
                        className="h-7 w-6 rounded flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Output Pins */}
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-recessed)] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: ROLE_CATEGORY_META.output.hex }}
                  />
                  外部出力ピン
                </span>
                <span className="text-[10.5px] font-mono-tabular text-[var(--text-muted)]">
                  {outputs.length}本
                </span>
              </div>

              {outputs.length === 0 ? (
                <p className="text-[11px] text-[var(--danger-text)] py-1">
                  外部出力なし（1本以上必要）
                </p>
              ) : (
                <div className="space-y-1.5">
                  {outputs.map((outp, idx) => (
                    <div key={outp.originalPortId} className="flex items-center gap-1">
                      <span className="text-[10px] font-mono-tabular text-[var(--text-muted)] w-7 shrink-0">
                        out{idx}
                      </span>
                      <input
                        type="text"
                        data-testid={`custom-modal-out-label-${idx}`}
                        value={outp.label}
                        maxLength={6}
                        aria-label={`出力ピン${idx + 1}の名前`}
                        onChange={(e) => {
                          const val = e.target.value;
                          setOutputs((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, label: val } : item,
                            ),
                          );
                        }}
                        className="flex-1 min-w-0 h-7 px-2 rounded bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs font-mono-tabular font-semibold text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-primary)]"
                      />
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => setOutputs((prev) => moveItem(prev, idx, -1))}
                        aria-label={`出力ピン${idx + 1}を上に移動`}
                        className="h-7 w-6 rounded flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === outputs.length - 1}
                        onClick={() => setOutputs((prev) => moveItem(prev, idx, 1))}
                        aria-label={`出力ピン${idx + 1}を下に移動`}
                        className="h-7 w-6 rounded flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Save to My IC Library Checkbox */}
          <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-recessed)] cursor-pointer select-none">
            <input
              type="checkbox"
              data-testid="custom-modal-save-library-checkbox"
              checked={saveToLibrary}
              onChange={(e) => setSaveToLibrary(e.target.checked)}
              className="mt-0.5 rounded accent-[#E45D91]"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                <BookmarkPlus className="w-3.5 h-3.5 text-[#E45D91]" />
                <span>マイICライブラリにも同時登録する</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                登録すると左パレットの「マイIC」から他の回路にも何度でも配置でき、内部編集時の同期更新にも対応します。
              </p>
            </div>
          </label>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[var(--border-subtle)] bg-[var(--surface-recessed)] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-panel)] hover:bg-[var(--surface-hover)] text-xs font-medium text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            キャンセル
          </button>
          <button
            type="submit"
            disabled={!validation.canCreate}
            data-testid="custom-modal-confirm-btn"
            style={{ backgroundColor: ROLE_CATEGORY_META.custom.hex }}
            className="h-9 px-4 rounded-md text-xs font-bold text-white hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all"
          >
            オリジナル回路を作成
          </button>
        </div>
      </form>
    </div>
  );
}
