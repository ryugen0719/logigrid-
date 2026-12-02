import { useState } from 'react';
import {
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  FolderOutput,
  Power,
  StepForward,
  Table2,
  X,
} from 'lucide-react';
import type { CircuitNode, GateType } from '../types/circuit';
import {
  computeSevenSeg,
  evaluateFullAdder,
  evaluateGate,
  getNodeDefinition,
} from '../utils/gates';
import { GateSymbol } from './GateSymbol';

interface GateInspectorProps {
  node: CircuitNode;
  value: 0 | 1;
  portValues: Record<string, 0 | 1>;
  onToggleInput: (nodeId: string) => void;
  onStepClock?: () => void;
  onUpdateLabel: (nodeId: string, label: string) => void;
  onUpdateCustomMeta?: (nodeId: string, patch: { title?: string; memo?: string }) => void;
  onSaveCustomToLibrary?: (nodeId: string) => void;
  onUnpackCustom?: (nodeId: string) => void;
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
  onToggleInput,
  onStepClock,
  onUpdateLabel,
  onUpdateCustomMeta,
  onSaveCustomToLibrary,
  onUnpackCustom,
  onDismiss,
}: GateInspectorProps) {
  const [showTruthTable, setShowTruthTable] = useState(false);
  const def = getNodeDefinition(node);
  const isIO =
    node.type === 'INPUT' ||
    node.type === 'CLOCK' ||
    node.type === 'OUTPUT' ||
    node.type === 'HEX7SEG';
  const isCustom = node.type === 'CUSTOM' && Boolean(node.custom);
  const isSequential = node.type === 'DFF';
  const hasTruthTable = !isIO && !isCustom && !isSequential;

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
      className="fixed left-3 bottom-[152px] sm:left-auto sm:right-3 sm:top-14 sm:bottom-auto z-25 w-[calc(100vw-24px)] max-w-[330px] max-h-[65vh] overflow-y-auto panel-glass border border-[#28364C] rounded-2xl p-3.5 space-y-2.5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-7 rounded-lg bg-[#161F30] border border-[#26354D] flex items-center justify-center shrink-0">
            <GateSymbol
              type={node.type}
              width={28}
              height={18}
              strokeColor={value === 1 ? '#34D399' : '#CBD5E1'}
            />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-slate-100 truncate">
              {def.japaneseName}
            </h3>
            <p className="text-[11px] text-slate-400 font-mono-tabular">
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
          className="min-h-[30px] min-w-[30px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Plain Japanese explanation */}
      {!isCustom && (
        <p className="text-xs text-slate-300 leading-relaxed">{def.description}</p>
      )}

      {/* Custom Block Metadata + Pin States + Save to Library + Unpack */}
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
              className="w-full min-h-[36px] px-2.5 rounded-xl bg-[#0A0F18] border border-[#243248] text-xs font-semibold text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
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
              className="w-full px-2.5 py-2 rounded-xl bg-[#0A0F18] border border-[#243248] text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 resize-none"
            />
          </div>

          {(node.custom.inputs.length > 0 || node.custom.outputs.length > 0) && (
            <div className="rounded-xl bg-[#0A0F18]/90 border border-[#1E2A3D] p-2 space-y-1 text-[11px] font-mono-tabular">
              {node.custom.inputs.length > 0 && (
                <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-slate-400">
                  <span className="text-slate-500">入力:</span>
                  {node.custom.inputs.map((inp) => {
                    const v = portValues[inp.portId] ?? 0;
                    return (
                      <span
                        key={inp.portId}
                        className={v === 1 ? 'text-emerald-300 font-semibold' : 'text-slate-400'}
                      >
                        {inp.label}={v}
                      </span>
                    );
                  })}
                </div>
              )}
              {node.custom.outputs.length > 0 && (
                <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-slate-400">
                  <span className="text-slate-500">出力:</span>
                  {node.custom.outputs.map((outp) => {
                    const v = portValues[outp.portId] ?? 0;
                    return (
                      <span
                        key={outp.portId}
                        className={v === 1 ? 'text-emerald-300 font-semibold' : 'text-slate-400'}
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
                className="w-full min-h-[38px] px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-xs font-semibold text-sky-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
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
                className="w-full min-h-[36px] px-3 rounded-xl bg-[#161F30] hover:bg-[#1E2A40] border border-[#28364C] text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <FolderOutput className="w-3.5 h-3.5 text-slate-400" />
                <span>元の部品に展開して戻す</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Editable label + action for IO / DFF / MUX2 / ADDER / standard gates */}
      {!isCustom && (
        <div className="flex items-center gap-2 pt-0.5">
          <input
            type="text"
            data-testid="node-label-input"
            value={node.label ?? ''}
            autoFocus={node.type === 'INPUT'}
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
                    : 'ラベル (任意)'
            }
            aria-label="部品ラベル"
            className="flex-1 min-w-0 min-h-[36px] px-2.5 rounded-xl bg-[#0A0F18] border border-[#243248] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
          />
          {node.type === 'INPUT' && (
            <button
              type="button"
              onClick={() => onToggleInput(node.id)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                value === 1
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'bg-[#172133] text-slate-200 hover:bg-[#1F2C42] border border-[#2A3A54]'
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
              className="min-h-[36px] px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-xs font-semibold text-sky-200 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <StepForward className="w-3.5 h-3.5" />
              <span>1パルス</span>
            </button>
          )}
        </div>
      )}

      {/* Truth Table Toggle for Combinational Gates */}
      {hasTruthTable && (
        <div>
          <button
            type="button"
            onClick={() => setShowTruthTable((v) => !v)}
            aria-expanded={showTruthTable}
            className="w-full min-h-[34px] px-2.5 rounded-xl bg-[#161F30] hover:bg-[#1E2A40] border border-[#26344B] text-xs font-medium text-slate-200 flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Table2 className="w-3.5 h-3.5 text-sky-400" />
              真理値表（動作のルール）
            </span>
            {showTruthTable ? (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>

          {showTruthTable && (
            <div className="mt-2 rounded-xl overflow-hidden border border-[#243248] bg-[#0A0F18]/95">
              <table className="w-full text-center text-xs font-mono-tabular">
                <thead className="bg-white/5 text-slate-400">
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
                        <th className="py-1.5 font-medium text-slate-200">S</th>
                        <th className="py-1.5 font-medium text-slate-200">Cout</th>
                      </>
                    ) : (
                      <th className="py-1.5 font-medium text-slate-200">出力 Y</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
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
                            ? 'bg-sky-500/15 text-slate-100 font-semibold'
                            : 'text-slate-400'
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
                              outVal === 1 ? 'text-emerald-400' : 'text-slate-400'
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
