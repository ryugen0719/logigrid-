import { useState } from 'react';
import { ChevronDown, ChevronUp, FolderOutput, Power, Table2, X } from 'lucide-react';
import type { CircuitNode, GateType } from '../types/circuit';
import { computeSevenSeg, evaluateGate, getNodeDefinition } from '../utils/gates';
import { GateSymbol } from './GateSymbol';

interface GateInspectorProps {
  node: CircuitNode;
  value: 0 | 1;
  portValues: Record<string, 0 | 1>;
  onToggleInput: (nodeId: string) => void;
  onUpdateLabel: (nodeId: string, label: string) => void;
  onUpdateCustomMeta?: (nodeId: string, patch: { title?: string; memo?: string }) => void;
  onUnpackCustom?: (nodeId: string) => void;
  onDismiss: () => void;
}

function getTruthTableRows(type: GateType): { inputs: (0 | 1)[]; out: 0 | 1 }[] {
  if (type === 'NOT') {
    return [
      { inputs: [0], out: evaluateGate('NOT', [0]) },
      { inputs: [1], out: evaluateGate('NOT', [1]) },
    ];
  }
  const pairs: (0 | 1)[][] = [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ];
  return pairs.map((inputs) => ({
    inputs,
    out: evaluateGate(type, inputs),
  }));
}

export function GateInspector({
  node,
  value,
  portValues,
  onToggleInput,
  onUpdateLabel,
  onUpdateCustomMeta,
  onUnpackCustom,
  onDismiss,
}: GateInspectorProps) {
  const [showTruthTable, setShowTruthTable] = useState(false);
  const def = getNodeDefinition(node);
  const isIO = node.type === 'INPUT' || node.type === 'OUTPUT' || node.type === 'HEX7SEG';
  const isCustom = node.type === 'CUSTOM' && Boolean(node.custom);
  const isLogicGate = !isIO && !isCustom;

  const inA = portValues['in0'] ?? 0;
  const inB = portValues['in1'] ?? 0;
  const isTwoInput = def.ports.filter((p) => p.direction === 'in').length === 2;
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
      className="fixed left-3 bottom-[142px] sm:bottom-[84px] z-25 w-[calc(100vw-24px)] max-w-[330px] bg-[#131822]/95 backdrop-blur-md border border-white/12 rounded-2xl p-3.5 shadow-2xl space-y-2.5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-7 rounded-lg bg-[#1A2130] border border-white/8 flex items-center justify-center shrink-0">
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
                  2進: {sevenSeg.binary} · 16進: {sevenSeg.hex} · 10進: {sevenSeg.value}
                </span>
              ) : isCustom && node.custom ? (
                <span>
                  内部 {node.custom.nodes.length}部品 · 入力 {node.custom.inputs.length} · 出力{' '}
                  {node.custom.outputs.length}
                </span>
              ) : isLogicGate ? (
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
                <span>現在の信号: {value === 1 ? '1 (ON)' : '0 (OFF)'}</span>
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="ガイドを閉じる"
          className="min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Plain Japanese explanation */}
      {!isCustom && (
        <p className="text-xs text-slate-300 leading-relaxed">{def.description}</p>
      )}

      {/* Custom Block Metadata + Pin States + Unpack */}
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
              className="w-full min-h-[36px] px-2.5 rounded-xl bg-[#0B0E14] border border-white/12 text-xs font-semibold text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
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
              className="w-full px-2.5 py-2 rounded-xl bg-[#0B0E14] border border-white/12 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 resize-none"
            />
          </div>

          {(node.custom.inputs.length > 0 || node.custom.outputs.length > 0) && (
            <div className="rounded-xl bg-[#0B0E14]/80 border border-white/8 p-2 space-y-1 text-[11px] font-mono-tabular">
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

          {onUnpackCustom && (
            <button
              type="button"
              data-testid="unpack-custom-btn"
              onClick={() => onUnpackCustom(node.id)}
              className="w-full min-h-[38px] px-3 rounded-xl bg-[#1A2130] hover:bg-[#232C3F] border border-white/10 text-xs font-semibold text-sky-300 flex items-center justify-center gap-1.5 transition-colors"
            >
              <FolderOutput className="w-3.5 h-3.5" />
              <span>元の部品に展開して戻す</span>
            </button>
          )}
        </div>
      )}

      {/* Controls by IO node type */}
      {isIO && (
        <div className="flex items-center gap-2 pt-0.5">
          <input
            type="text"
            value={node.label ?? ''}
            onChange={(e) => onUpdateLabel(node.id, e.target.value)}
            maxLength={12}
            placeholder={
              node.type === 'INPUT'
                ? 'ラベル (例: A)'
                : node.type === 'HEX7SEG'
                  ? 'ラベル (例: 表示)'
                  : 'ラベル (例: 結果)'
            }
            aria-label="部品ラベル"
            className="flex-1 min-w-0 min-h-[36px] px-2.5 rounded-xl bg-[#0B0E14] border border-white/12 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
          />
          {node.type === 'INPUT' && (
            <button
              type="button"
              onClick={() => onToggleInput(node.id)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                value === 1
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'bg-[#1A2130] text-slate-200 hover:bg-[#232C3F] border border-white/10'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{value === 1 ? '1 → 0へ' : '0 → 1へ'}</span>
            </button>
          )}
        </div>
      )}

      {/* Truth Table Toggle for Logic Gates */}
      {isLogicGate && (
        <div>
          <button
            type="button"
            onClick={() => setShowTruthTable((v) => !v)}
            aria-expanded={showTruthTable}
            className="w-full min-h-[34px] px-2.5 rounded-xl bg-[#1A2130] hover:bg-[#232C3F] border border-white/8 text-xs font-medium text-slate-200 flex items-center justify-between transition-colors"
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
            <div className="mt-2 rounded-xl overflow-hidden border border-white/10 bg-[#0B0E14]/90">
              <table className="w-full text-center text-xs font-mono-tabular">
                <thead className="bg-white/5 text-slate-400">
                  <tr>
                    <th className="py-1.5 font-medium">A</th>
                    {isTwoInput && <th className="py-1.5 font-medium">B</th>}
                    <th className="py-1.5 font-medium text-slate-200">出力 Y</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {getTruthTableRows(node.type).map((row, idx) => {
                    const isCurrentRow = isTwoInput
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
                        <td className="py-1">{row.inputs[0]}</td>
                        {isTwoInput && <td className="py-1">{row.inputs[1]}</td>}
                        <td
                          className={`py-1 font-semibold ${
                            row.out === 1 ? 'text-emerald-400' : 'text-slate-400'
                          }`}
                        >
                          {row.out}
                        </td>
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
