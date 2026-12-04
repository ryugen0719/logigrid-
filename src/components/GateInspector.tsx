import { useState } from 'react';
import {
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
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
  evaluateFullAdder,
  evaluateGate,
  GATE_DEFINITIONS,
  getNodeDefinition,
} from '../utils/gates';
import { CANVAS_THEMES, getGateVisualCategory } from '../utils/theme';
import { GateSymbol } from './GateSymbol';

interface GateInspectorProps {
  node: CircuitNode;
  value: 0 | 1;
  portValues: Record<string, 0 | 1>;
  theme: ThemeMode;
  onToggleInput: (nodeId: string) => void;
  onStepClock?: () => void;
  onUpdateLabel: (nodeId: string, label: string) => void;
  onReplaceGate?: (nodeId: string, nextType: GateType) => void;
  onUpdateCustomMeta?: (nodeId: string, patch: { title?: string; memo?: string }) => void;
  onSaveCustomToLibrary?: (nodeId: string) => void;
  onUnpackCustom?: (nodeId: string) => void;
  onBranchFromReroute?: (nodeId: string) => void;
  onDissolveReroute?: (nodeId: string) => void;
  dockSide?: 'right' | 'left';
  isLockedPin?: boolean;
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
  onReplaceGate,
  onUpdateCustomMeta,
  onSaveCustomToLibrary,
  onUnpackCustom,
  onBranchFromReroute,
  onDissolveReroute,
  dockSide = 'right',
  isLockedPin = false,
  onDismiss,
}: GateInspectorProps) {
  const [showTruthTable, setShowTruthTable] = useState(false);
  const [showReplaceGate, setShowReplaceGate] = useState(false);
  const [showAllReplace, setShowAllReplace] = useState(false);
  const def = getNodeDefinition(node);
  const palette = CANVAS_THEMES[theme];
  const catToken = palette.categoryColors[getGateVisualCategory(node.type)];
  const isReroute = node.type === 'REROUTE';
  const replaceGroups =
    !node.custom && !isReroute ? getReplacementGateGroups(node.type) : [];
  const isIO =
    node.type === 'INPUT' ||
    node.type === 'CLOCK' ||
    node.type === 'OUTPUT' ||
    node.type === 'HEX7SEG';
  const isCustom = node.type === 'CUSTOM' && Boolean(node.custom);
  const isSequential = node.type === 'DFF';
  const hasTruthTable = !isIO && !isCustom && !isSequential && !isReroute;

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

  return (
    <aside
      data-testid="gate-inspector"
      aria-label="選択中の部品ガイド"
      className={`absolute left-3 bottom-3 sm:top-3 sm:bottom-auto z-25 w-[min(320px,calc(100%-24px))] max-h-[calc(100%-24px)] overflow-y-auto surface-floating border border-[var(--border-strong)] rounded-xl p-3.5 space-y-3 ${
        dockSide === 'left' ? 'sm:left-3 sm:right-auto' : 'sm:left-auto sm:right-3'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-7 rounded-md flex items-center justify-center shrink-0"
            style={{
              backgroundColor: catToken.blockFill,
            }}
          >
            <GateSymbol
              type={node.type}
              width={28}
              height={18}
              strokeColor={value === 1 ? palette.signalOnBlock : '#FFFFFF'}
            />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-[var(--text-primary)] truncate">
              {def.japaneseName}
            </h3>
            <p className="text-[11px] text-[var(--text-secondary)] font-mono-tabular">
              {sevenSeg ? (
                <span>
                  2進:{sevenSeg.binary} · 16進:{sevenSeg.hex} · 10進:{sevenSeg.value}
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
              onChange={(e) =>
                onUpdateCustomMeta?.(node.id, { title: e.target.value })
              }
              maxLength={48}
              placeholder="ブロック名（例: 半加算器）"
              aria-label="機能ブロック名"
              className="w-full h-8 px-2.5 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--text-secondary)]"
            />
            <textarea
              data-testid="custom-block-memo-input"
              value={node.custom.memo ?? ''}
              onChange={(e) =>
                onUpdateCustomMeta?.(node.id, { memo: e.target.value })
              }
              rows={2}
              maxLength={300}
              placeholder="このブロックの役割メモ..."
              aria-label="機能ブロックメモ"
              className="w-full px-2.5 py-2 rounded-md bg-[var(--surface-recessed)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--text-secondary)] resize-none"
            />
          </div>

          {(node.custom.inputs.length > 0 || node.custom.outputs.length > 0) && (
            <div className="py-2 border-y border-[var(--border-divider)] space-y-1 text-[11px] font-mono-tabular">
              {node.custom.inputs.length > 0 && (
                <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[var(--text-secondary)]">
                  <span className="text-[var(--text-muted)]">入力:</span>
                  {node.custom.inputs.map((inp) => {
                    const v = portValues[inp.portId] ?? 0;
                    return (
                      <span
                        key={inp.portId}
                        className={v === 1 ? 'text-[var(--signal-high-text)] font-semibold' : 'text-[var(--text-secondary)]'}
                      >
                        {inp.label}={v}
                      </span>
                    );
                  })}
                </div>
              )}
              {node.custom.outputs.length > 0 && (
                <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[var(--text-secondary)]">
                  <span className="text-[var(--text-muted)]">出力:</span>
                  {node.custom.outputs.map((outp) => {
                    const v = portValues[outp.portId] ?? 0;
                    return (
                      <span
                        key={outp.portId}
                        className={v === 1 ? 'text-[var(--signal-high-text)] font-semibold' : 'text-[var(--text-secondary)]'}
                      >
                        {outp.label}={v}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-1.5">
            {onSaveCustomToLibrary && (
              <button
                type="button"
                data-testid="save-custom-to-library-btn"
                onClick={() => onSaveCustomToLibrary(node.id)}
                className="w-full h-9 px-3 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-xs font-semibold text-[var(--btn-primary-text)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>マイICライブラリに保存</span>
              </button>
            )}
            {onUnpackCustom && (
              <button
                type="button"
                data-testid="unpack-custom-btn"
                onClick={() => onUnpackCustom(node.id)}
                className="w-full h-8 px-3 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <FolderOutput className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                <span>元の部品に展開して戻す</span>
              </button>
            )}
          </div>
        </div>
      )}

      {!isCustom && (
        <div className="flex items-center gap-2 pt-0.5">
          <input
            type="text"
            data-testid="node-label-input"
            value={node.label ?? ''}
            disabled={isLockedPin}
            autoFocus={node.type === 'INPUT' && !isLockedPin}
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

      {isReroute && (onBranchFromReroute || onDissolveReroute) && (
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

      {!isCustom && !isReroute && onReplaceGate && replaceGroups.length > 0 && (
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
