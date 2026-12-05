import { useState } from 'react';
import {
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  FolderOpen,
  FolderOutput,
  GitFork,
  Power,
  RefreshCw,
  StepForward,
  Table2,
  Unlink2,
  X,
} from 'lucide-react';
import type { CircuitNode, GateType, ThemeMode } from '../types/circuit';
import { getReplacementGateGroups } from '../utils/circuitOps';
import {
  computeSevenSeg,
  CPU_ROM_PRESETS,
  disassembleCpuInstruction,
  evaluateAlu4,
  evaluateDec24,
  evaluateFullAdder,
  evaluateGate,
  GATE_DEFINITIONS,
  getNodeDefinition,
  sanitizeRomData,
} from '../utils/gates';
import {
  CANVAS_THEMES,
  ROLE_CATEGORY_META,
  getGateVisualCategory,
} from '../utils/theme';
import { GateSymbol } from './GateSymbol';

interface GateInspectorProps {
  node: CircuitNode;
  value: 0 | 1;
  portValues: Record<string, 0 | 1>;
  theme: ThemeMode;
  onToggleInput: (nodeId: string) => void;
  onStepClock?: () => void;
  onUpdateLabel: (nodeId: string, label: string) => void;
  onUpdateRomData?: (nodeId: string, romData: number[]) => void;
  onReplaceGate?: (nodeId: string, nextType: GateType) => void;
  onUpdateCustomMeta?: (nodeId: string, patch: { title?: string; memo?: string }) => void;
  onCommitCustomTitle?: (nodeId: string, title: string) => void;
  onUpdateCustomPinLabel?: (
    nodeId: string,
    direction: 'in' | 'out',
    portId: string,
    label: string,
  ) => void;
  onEditCustomInternals?: (nodeId: string) => void;
  onSaveCustomToLibrary?: (nodeId: string) => void;
  onUnpackCustom?: (nodeId: string) => void;
  onBranchFromReroute?: (nodeId: string) => void;
  onDissolveReroute?: (nodeId: string) => void;
  dockSide?: 'right' | 'left';
  isLockedPin?: boolean;
  readOnly?: boolean;
  onDismiss: () => void;
}

function getTruthTableRows(type: GateType): { inputs: (0 | 1)[]; out: (0 | 1)[] }[] {
  if (type === 'NOT') {
    return [
      { inputs: [0], out: [evaluateGate('NOT', [0])] },
      { inputs: [1], out: [evaluateGate('NOT', [1])] },
    ];
  }
  if (type === 'MUX2') {
    const rows: { inputs: (0 | 1)[]; out: (0 | 1)[] }[] = [];
    for (const s of [0, 1] as const) {
      for (const a of [0, 1] as const) {
        for (const b of [0, 1] as const) {
          rows.push({
            inputs: [a, b, s],
            out: [evaluateGate('MUX2', [a, b, s])],
          });
        }
      }
    }
    return rows;
  }
  if (type === 'ADDER') {
    const rows: { inputs: (0 | 1)[]; out: (0 | 1)[] }[] = [];
    for (const a of [0, 1] as const) {
      for (const b of [0, 1] as const) {
        for (const cin of [0, 1] as const) {
          const r = evaluateFullAdder(a, b, cin);
          rows.push({
            inputs: [a, b, cin],
            out: [r.sum, r.cout],
          });
        }
      }
    }
    return rows;
  }
  const pairs: (0 | 1)[][] = [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ];
  return pairs.map((inputs) => ({
    inputs,
    out: [evaluateGate(type, inputs)],
  }));
}

export function GateInspector({
  node,
  value,
  portValues,
  theme,
  onToggleInput,
  onStepClock,
  onUpdateLabel,
  onUpdateRomData,
  onReplaceGate,
  onUpdateCustomMeta,
  onCommitCustomTitle,
  onUpdateCustomPinLabel,
  onEditCustomInternals,
  onSaveCustomToLibrary,
  onUnpackCustom,
  onBranchFromReroute,
  onDissolveReroute,
  dockSide = 'right',
  isLockedPin = false,
  readOnly = false,
  onDismiss,
}: GateInspectorProps) {
  const [showTruthTable, setShowTruthTable] = useState(false);
  const [showReplaceGate, setShowReplaceGate] = useState(false);
  const [showAllReplace, setShowAllReplace] = useState(false);
  const def = getNodeDefinition(node);
  const palette = CANVAS_THEMES[theme];
  const roleCategory = getGateVisualCategory(node.type);
  const roleMeta = ROLE_CATEGORY_META[roleCategory];
  const catToken = palette.categoryColors[roleCategory];
  const isReroute = node.type === 'REROUTE';
  const replaceGroups =
    !node.custom && !isReroute ? getReplacementGateGroups(node.type) : [];
  const isIO =
    node.type === 'INPUT' ||
    node.type === 'CLOCK' ||
    node.type === 'OUTPUT' ||
    node.type === 'HEX7SEG' ||
    node.type === 'LEDMATRIX';
  const isCustom = node.type === 'CUSTOM' && Boolean(node.custom);
  const isSequential = node.type === 'DFF' || node.type === 'REG4';
  const isComplexBlock =
    node.type === 'ROM16' || node.type === 'ALU4' || node.type === 'DEC24';
  const hasTruthTable =
    !isIO && !isCustom && !isSequential && !isReroute && !isComplexBlock;

  const inA = portValues['in0'] ?? 0;
  const inB = portValues['in1'] ?? 0;
  const inC = portValues['in2'] ?? 0;
  const isTwoInput = def.ports.filter((p) => p.direction === 'in').length === 2;
  const isThreeInput = def.ports.filter((p) => p.direction === 'in').length === 3;

  const sevenSeg =
    node.type === 'HEX7SEG'
      ? computeSevenSeg(
          portValues['in3'] ?? 0,
          portValues['in2'] ?? 0,
          portValues['in1'] ?? 0,
          portValues['in0'] ?? 0,
        )
      : null;

  const reg4Val =
    node.type === 'REG4'
      ? ((portValues['q3'] ?? 0) << 3) |
        ((portValues['q2'] ?? 0) << 2) |
        ((portValues['q1'] ?? 0) << 1) |
        (portValues['q0'] ?? 0)
      : 0;

  const romState =
    node.type === 'ROM16'
      ? (() => {
          const data = sanitizeRomData(node.romData);
          const addr =
            ((portValues['a3'] ?? 0) << 3) |
            ((portValues['a2'] ?? 0) << 2) |
            ((portValues['a1'] ?? 0) << 1) |
            (portValues['a0'] ?? 0);
          const byte = data[addr & 0x0f] ?? 0;
          return { data, addr: addr & 0x0f, byte };
        })()
      : null;

  const aluState =
    node.type === 'ALU4'
      ? evaluateAlu4(
          portValues['a3'] ?? 0,
          portValues['a2'] ?? 0,
          portValues['a1'] ?? 0,
          portValues['a0'] ?? 0,
          portValues['b3'] ?? 0,
          portValues['b2'] ?? 0,
          portValues['b1'] ?? 0,
          portValues['b0'] ?? 0,
          portValues['op1'] ?? 0,
          portValues['op0'] ?? 0,
        )
      : null;

  const dec24State =
    node.type === 'DEC24'
      ? evaluateDec24(portValues['in1'] ?? 0, portValues['in0'] ?? 0)
      : null;

  return (
    <aside
      data-testid="gate-inspector"
      aria-label="選択中の部品ガイド"
      className={`absolute left-[calc(0.75rem+var(--safe-left))] bottom-3 lg:bottom-[calc(0.75rem+var(--safe-bottom))] sm:top-[var(--editor-overlay-top)] sm:bottom-auto z-25 w-[min(320px,calc(100%-1.5rem-var(--safe-left)-var(--safe-right)))] max-h-[calc(100%-var(--editor-overlay-top)-0.75rem)] overflow-y-auto surface-floating border border-[var(--border-strong)] rounded-xl p-3.5 space-y-3 ${
        dockSide === 'left'
          ? 'sm:left-[calc(0.75rem+var(--safe-left))] sm:right-auto'
          : 'sm:left-auto sm:right-[calc(0.75rem+var(--safe-right))]'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-7 rounded-md border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: catToken.blockFill,
              borderColor: catToken.blockBorder,
            }}
          >
            <GateSymbol
              type={node.type}
              width={28}
              height={18}
              strokeColor={catToken.blockIconStroke}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <h3 className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {def.japaneseName}
              </h3>
              <span
                className="text-[10px] font-mono-tabular font-semibold shrink-0"
                style={{ color: catToken.text }}
              >
                {roleMeta.labelJa}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] font-mono-tabular">
              {sevenSeg ? (
                <span>
                  2進:{sevenSeg.binary} · 16進:{sevenSeg.hex} · 10進:{sevenSeg.value}
                </span>
              ) : node.type === 'REG4' ? (
                <span>
                  Q=0x{reg4Val.toString(16).toUpperCase()} ({reg4Val.toString(2).padStart(4, '0')}) · 10進:{reg4Val}
                </span>
              ) : romState ? (
                <span>
                  @{romState.addr.toString(16).toUpperCase()} → 0x
                  {romState.byte.toString(16).toUpperCase().padStart(2, '0')} (
                  {disassembleCpuInstruction(romState.byte)})
                </span>
              ) : aluState ? (
                <span>
                  {aluState.opName} → Y=0x{aluState.value.toString(16).toUpperCase()} · C={aluState.cout} · Z={aluState.zero}
                </span>
              ) : dec24State ? (
                <span>
                  選択出力: Y{dec24State.selected} (A1={portValues['in1'] ?? 0}, A0={portValues['in0'] ?? 0})
                </span>
              ) : node.type === 'LEDMATRIX' ? (
                <span>
                  点灯ドット:{' '}
                  {[0, 1, 2, 3].reduce(
                    (acc, r) =>
                      acc +
                      [0, 1, 2, 3].filter(
                        (c) =>
                          (portValues[`r${r}`] ?? 0) === 1 &&
                          (portValues[`c${c}`] ?? 0) === 1,
                      ).length,
                    0,
                  )}
                  /16
                </span>
              ) : isCustom && node.custom ? (
                <span>
                  内部 {node.custom.nodes.length}部品 · IN {node.custom.inputs.length} · OUT{' '}
                  {node.custom.outputs.length}
                </span>
              ) : node.type === 'DFF' ? (
                <span>
                  D={inA} · CLK={inB} · RST={inC} → Q={portValues['out0'] ?? value}
                </span>
              ) : node.type === 'ADDER' ? (
                <span>
                  A={inA} · B={inB} · Cin={inC} → S={portValues['out0'] ?? 0} · Cout=
                  {portValues['out1'] ?? 0}
                </span>
              ) : node.type === 'MUX2' ? (
                <span>
                  A={inA} · B={inB} · S={inC} → Y={value}
                </span>
              ) : hasTruthTable ? (
                isTwoInput ? (
                  <span>
                    現在: A={inA} · B={inB} → Y={value}
                  </span>
                ) : (
                  <span>
                    現在: A={inA} → Y={value}
                  </span>
                )
              ) : (
                <span>現在の信号: {value === 1 ? '1 (HIGH)' : '0 (LOW)'}</span>
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="ガイドを閉じる"
          className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {!isCustom && (
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{def.description}</p>
      )}

      {isCustom && node.custom && (
        <div className="space-y-2.5">
          <div className="space-y-1.5">
            <input
              type="text"
              data-testid="custom-block-title-input"
              value={node.custom.title}
              disabled={readOnly}
              onChange={(e) =>
                onUpdateCustomMeta?.(node.id, { title: e.target.value })
              }
              onBlur={(e) =>
                onCommitCustomTitle?.(node.id, e.target.value)
              }
              maxLength={48}
              placeholder="ブロック名（例: 半加算器）"
              aria-label="機能ブロック名"
              className="w-full h-8 px-2.5 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--text-secondary)] disabled:opacity-65 disabled:cursor-not-allowed"
            />
            <textarea
              data-testid="custom-block-memo-input"
              value={node.custom.memo ?? ''}
              disabled={readOnly}
              onChange={(e) =>
                onUpdateCustomMeta?.(node.id, { memo: e.target.value })
              }
              rows={2}
              maxLength={300}
              placeholder="このブロックの役割メモ..."
              aria-label="機能ブロックメモ"
              className="w-full px-2.5 py-2 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--text-secondary)] resize-none disabled:opacity-65 disabled:cursor-not-allowed"
            />
          </div>

          {(node.custom.inputs.length > 0 || node.custom.outputs.length > 0) && (
            <div className="py-2 border-y border-[var(--border-divider)] space-y-2 text-[11px] font-mono-tabular">
              {node.custom.inputs.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold text-[var(--text-muted)]">
                    外部入力ピン（現在値）
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {node.custom.inputs.map((inp) => {
                      const v = portValues[inp.portId] ?? 0;
                      return (
                        <div
                          key={inp.portId}
                          className="flex items-center gap-1 rounded bg-[var(--surface-recessed)] border border-[var(--border-subtle)] px-1.5 py-0.5"
                        >
                          {onUpdateCustomPinLabel && !readOnly ? (
                            <input
                              type="text"
                              value={inp.label}
                              maxLength={6}
                              aria-label={`入力ピン ${inp.portId} の名前`}
                              onChange={(e) =>
                                onUpdateCustomPinLabel(
                                  node.id,
                                  'in',
                                  inp.portId,
                                  e.target.value,
                                )
                              }
                              className="w-full min-w-0 bg-transparent text-[11px] font-semibold text-[var(--text-primary)] focus:outline-none"
                            />
                          ) : (
                            <span className="truncate flex-1 text-[var(--text-primary)]">
                              {inp.label}
                            </span>
                          )}
                          <span
                            className={`shrink-0 font-bold ${
                              v === 1
                                ? 'text-[var(--signal-high-text)]'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {v}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {node.custom.outputs.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold text-[var(--text-muted)]">
                    外部出力ピン（現在値）
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {node.custom.outputs.map((outp) => {
                      const v = portValues[outp.portId] ?? 0;
                      return (
                        <div
                          key={outp.portId}
                          className="flex items-center gap-1 rounded bg-[var(--surface-recessed)] border border-[var(--border-subtle)] px-1.5 py-0.5"
                        >
                          {onUpdateCustomPinLabel && !readOnly ? (
                            <input
                              type="text"
                              value={outp.label}
                              maxLength={6}
                              aria-label={`出力ピン ${outp.portId} の名前`}
                              onChange={(e) =>
                                onUpdateCustomPinLabel(
                                  node.id,
                                  'out',
                                  outp.portId,
                                  e.target.value,
                                )
                              }
                              className="w-full min-w-0 bg-transparent text-[11px] font-semibold text-[var(--text-primary)] focus:outline-none"
                            />
                          ) : (
                            <span className="truncate flex-1 text-[var(--text-primary)]">
                              {outp.label}
                            </span>
                          )}
                          <span
                            className={`shrink-0 font-bold ${
                              v === 1
                                ? 'text-[var(--signal-high-text)]'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {v}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {!readOnly && (
            <div className="grid grid-cols-1 gap-1.5">
              {onEditCustomInternals && (
                <button
                  type="button"
                  data-testid="edit-custom-internals-btn"
                  onClick={() => onEditCustomInternals(node.id)}
                  style={{ backgroundColor: ROLE_CATEGORY_META.custom.hex }}
                  className="w-full h-9 px-3 rounded-md text-xs font-semibold text-white hover:brightness-105 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>内部回路を確認・編集</span>
                </button>
              )}
              {onSaveCustomToLibrary && (
                <button
                  type="button"
                  data-testid="save-custom-to-library-btn"
                  onClick={() => onSaveCustomToLibrary(node.id)}
                  className="w-full h-8 px-3 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 text-[#E45D91]" />
                  <span>
                    {node.custom.libraryId
                      ? 'マイICライブラリを更新'
                      : 'マイICライブラリに保存'}
                  </span>
                </button>
              )}
              {onUnpackCustom && (
                <button
                  type="button"
                  data-testid="unpack-custom-btn"
                  onClick={() => onUnpackCustom(node.id)}
                  className="w-full h-8 px-3 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FolderOutput className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <span>元の部品に展開して戻す</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {!isCustom && (
        <div className="flex items-center gap-2 pt-0.5">
          <input
            type="text"
            data-testid="node-label-input"
            value={node.label ?? ''}
            disabled={isLockedPin || readOnly}
            autoFocus={node.type === 'INPUT' && !isLockedPin && !readOnly}
            onChange={(e) => onUpdateLabel(node.id, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onDismiss();
              }
            }}
            maxLength={16}
            placeholder={
              node.type === 'INPUT'
                ? 'ラベル (例: A)'
                : node.type === 'CLOCK'
                  ? 'ラベル (例: CLK)'
                  : node.type === 'DFF'
                    ? 'ラベル (例: BIT0)'
                    : node.type === 'REROUTE'
                      ? 'バス名 (例: CLK)'
                      : 'ラベル (任意)'
            }
            aria-label="部品ラベル"
            className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--text-secondary)] disabled:opacity-60 disabled:cursor-not-allowed"
          />
          {node.type === 'INPUT' && (
            <button
              type="button"
              onClick={() => onToggleInput(node.id)}
              className={`h-8 px-2.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                value === 1
                  ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                  : 'bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)] border border-[var(--border-strong)]'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{value === 1 ? '1 → 0' : '0 → 1'}</span>
            </button>
          )}
          {node.type === 'CLOCK' && onStepClock && (
            <button
              type="button"
              onClick={onStepClock}
              className="h-8 px-2.5 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <StepForward className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <span>1パルス</span>
            </button>
          )}
        </div>
      )}

      {romState && (
        <div
          data-testid="rom16-editor"
          className="pt-2 border-t border-[var(--border-divider)] space-y-2.5"
        >
          {!readOnly && onUpdateRomData && (
            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                プログラムプリセット (LogiCPU-4)
              </div>
              <div className="grid grid-cols-1 gap-1">
                {CPU_ROM_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`rom-preset-${preset.id}`}
                    onClick={() => onUpdateRomData(node.id, [...preset.data])}
                    className="text-left px-2.5 py-1.5 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                      {preset.name}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {preset.description}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[var(--text-secondary)]">
                16バイト ROM メモリ (Hex)
              </span>
              <span className="font-mono-tabular text-[10px] text-[var(--signal-high-text)] font-semibold">
                実行中: @0x{romState.addr.toString(16).toUpperCase()}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1 max-h-56 overflow-y-auto pr-0.5">
              {romState.data.map((byte, addr) => {
                const isActive = addr === romState.addr;
                const hexStr = byte.toString(16).toUpperCase().padStart(2, '0');
                return (
                  <div
                    key={addr}
                    className={`flex items-center gap-1 rounded px-1.5 py-1 border font-mono-tabular text-[10.5px] ${
                      isActive
                        ? 'bg-[var(--surface-active)] border-[var(--signal-high-border)]'
                        : 'bg-[var(--surface-recessed)] border-[var(--border-subtle)]'
                    }`}
                  >
                    <span
                      className={`w-4 shrink-0 font-bold ${
                        isActive
                          ? 'text-[var(--signal-high-text)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {addr.toString(16).toUpperCase()}:
                    </span>
                    {!readOnly && onUpdateRomData ? (
                      <input
                        type="text"
                        defaultValue={hexStr}
                        key={`${node.id}-${addr}-${hexStr}`}
                        maxLength={2}
                        aria-label={`ROMアドレス ${addr.toString(16).toUpperCase()}`}
                        onBlur={(e) => {
                          const parsed = parseInt(e.target.value.trim(), 16);
                          if (!Number.isNaN(parsed)) {
                            const next = [...romState.data];
                            next[addr] = parsed & 0xff;
                            onUpdateRomData(node.id, next);
                          } else {
                            e.target.value = hexStr;
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            (e.currentTarget as HTMLInputElement).blur();
                          }
                        }}
                        className="w-6 shrink-0 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] rounded px-0.5 text-center font-bold text-[var(--text-primary)] uppercase focus:outline-none focus:border-[var(--signal-high-border)]"
                      />
                    ) : (
                      <span className="w-6 shrink-0 text-center font-bold text-[var(--text-primary)]">
                        {hexStr}
                      </span>
                    )}
                    <span className="truncate text-[9.5px] text-[var(--text-secondary)]">
                      {disassembleCpuInstruction(byte)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {!readOnly && isReroute && (onBranchFromReroute || onDissolveReroute) && (
        <div className="pt-2 border-t border-[var(--border-divider)] grid grid-cols-1 gap-1.5">
          {onBranchFromReroute && (
            <button
              type="button"
              data-testid="inspector-reroute-branch-btn"
              onClick={() => onBranchFromReroute(node.id)}
              className="w-full h-8 px-3 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-xs font-semibold text-[var(--btn-primary-text)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <GitFork className="w-3.5 h-3.5" />
              <span>ここから分岐配線</span>
            </button>
          )}
          {onDissolveReroute && (
            <button
              type="button"
              data-testid="inspector-reroute-dissolve-btn"
              onClick={() => onDissolveReroute(node.id)}
              className="w-full h-8 px-3 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Unlink2 className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <span>中継点を解除（配線を直結）</span>
            </button>
          )}
        </div>
      )}

      {!readOnly && !isCustom && !isReroute && onReplaceGate && replaceGroups.length > 0 && (
        <div className="pt-1 border-t border-[var(--border-divider)]">
          <button
            type="button"
            data-testid="inspector-replace-toggle"
            onClick={() => setShowReplaceGate((v) => !v)}
            aria-expanded={showReplaceGate}
            className="w-full h-8 px-2 rounded-md hover:bg-[var(--surface-hover)] text-xs font-medium text-[var(--text-primary)] flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <RefreshCw className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <span>ゲートを置き換え</span>
            </span>
            {showReplaceGate ? (
              <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            )}
          </button>

          {showReplaceGate && (
            <div className="mt-2 space-y-2">
              {replaceGroups.length > 1 && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowAllReplace((v) => !v)}
                    className="text-[10.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    {showAllReplace ? '基本のみ' : 'すべて表示'}
                  </button>
                </div>
              )}
              <div className="space-y-1.5">
                {replaceGroups
                  .slice(0, showAllReplace ? replaceGroups.length : 1)
                  .map((group) => (
                    <div key={group.id} className="grid grid-cols-4 gap-1">
                      {group.gates.map((gateType) => {
                        const gDef = GATE_DEFINITIONS[gateType];
                        const isCurrent = gateType === node.type;
                        return (
                          <button
                            key={gateType}
                            type="button"
                            disabled={isCurrent}
                            data-testid={`inspector-replace-${gateType}`}
                            onClick={() => onReplaceGate(node.id, gateType)}
                            className={`h-7 px-1 rounded-md text-[10.5px] font-semibold font-mono-tabular border transition-colors truncate ${
                              isCurrent
                                ? 'bg-[var(--surface-active)] border-[var(--signal-high-border)] text-[var(--signal-high-text)] cursor-default'
                                : 'bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-primary)] cursor-pointer'
                            }`}
                          >
                            {gDef.label}
                          </button>
                        );
                      })}
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {hasTruthTable && (
        <div className="pt-1 border-t border-[var(--border-divider)]">
          <button
            type="button"
            onClick={() => setShowTruthTable((v) => !v)}
            aria-expanded={showTruthTable}
            className="w-full h-8 px-2 rounded-md hover:bg-[var(--surface-hover)] text-xs font-medium text-[var(--text-primary)] flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Table2 className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              真理値表（動作のルール）
            </span>
            {showTruthTable ? (
              <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            )}
          </button>

          {showTruthTable && (
            <div className="mt-2 rounded-md overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface-recessed)]">
              <table className="w-full text-center text-xs font-mono-tabular">
                <thead className="bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-b border-[var(--border-subtle)]">
                  <tr>
                    <th className="py-1.5 font-medium">A</th>
                    {(isTwoInput || isThreeInput) && (
                      <th className="py-1.5 font-medium">B</th>
                    )}
                    {isThreeInput && (
                      <th className="py-1.5 font-medium">
                        {node.type === 'ADDER' ? 'Cin' : 'S'}
                      </th>
                    )}
                    {node.type === 'ADDER' ? (
                      <>
                        <th className="py-1.5 font-medium text-[var(--text-primary)]">S</th>
                        <th className="py-1.5 font-medium text-[var(--text-primary)]">Cout</th>
                      </>
                    ) : (
                      <th className="py-1.5 font-medium text-[var(--text-primary)]">出力 Y</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-divider)]">
                  {getTruthTableRows(node.type).map((row, idx) => {
                    const isCurrentRow = isThreeInput
                      ? row.inputs[0] === inA &&
                        row.inputs[1] === inB &&
                        row.inputs[2] === inC
                      : isTwoInput
                        ? row.inputs[0] === inA && row.inputs[1] === inB
                        : row.inputs[0] === inA;
                    return (
                      <tr
                        key={idx}
                        className={
                          isCurrentRow
                            ? 'bg-[var(--surface-hover)] text-[var(--text-primary)] font-semibold'
                            : 'text-[var(--text-secondary)]'
                        }
                      >
                        {row.inputs.map((inpVal, i) => (
                          <td key={i} className="py-1">
                            {inpVal}
                          </td>
                        ))}
                        {row.out.map((outVal, i) => (
                          <td
                            key={i}
                            className={`py-1 font-semibold ${
                              outVal === 1
                                ? 'text-[var(--signal-high-text)]'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {outVal}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
