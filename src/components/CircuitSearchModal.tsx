import { useEffect, useMemo, useRef, useState } from 'react';
import { Cpu, Layers, Search, X } from 'lucide-react';
import type { CircuitGroup, CircuitNode, CircuitWire } from '../types/circuit';
import { computeCircuitMetrics } from '../utils/circuitOps';
import { getNodeDefinition } from '../utils/gates';

interface CircuitSearchModalProps {
  isOpen: boolean;
  nodes: CircuitNode[];
  wires: CircuitWire[];
  groups: CircuitGroup[];
  nodeValues: Record<string, 0 | 1>;
  onSelectNode: (nodeId: string) => void;
  onSelectGroup: (groupId: string) => void;
  onClose: () => void;
}

export function CircuitSearchModal({
  isOpen,
  nodes,
  wires,
  groups,
  nodeValues,
  onSelectNode,
  onSelectGroup,
  onClose,
}: CircuitSearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(t);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const metrics = useMemo(
    () => computeCircuitMetrics(nodes, wires),
    [nodes, wires],
  );

  const normalized = query.trim().toLowerCase();

  const matchedGroups = useMemo(() => {
    if (!normalized) return groups.slice(0, 8);
    return groups.filter(
      (g) =>
        g.title.toLowerCase().includes(normalized) ||
        g.memo.toLowerCase().includes(normalized),
    );
  }, [groups, normalized]);

  const matchedNodes = useMemo(() => {
    if (!normalized) return nodes.slice(0, 24);
    return nodes.filter((n) => {
      const def = getNodeDefinition(n);
      const text = [
        n.label ?? '',
        n.type,
        def.label,
        def.japaneseName,
        n.custom?.title ?? '',
        n.custom?.memo ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return text.includes(normalized);
    });
  }, [nodes, normalized]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/72 px-4 pt-16 sm:pt-24"
      onClick={onClose}
      data-testid="circuit-search-modal"
    >
      <div
        className="w-full max-w-lg rounded-2xl panel-glass border border-[#28364C] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search input header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#1E293B]">
          <Search className="w-4 h-4 text-sky-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="部品名・ゲート種別・エリア名で検索してジャンプ..."
            data-testid="circuit-search-input"
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-[#1E293B] transition-colors cursor-pointer"
            aria-label="閉じる"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Circuit metrics bar */}
        <div className="px-4 py-2 bg-[#0B1019] border-b border-[#1A2436] flex items-center flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono-tabular text-slate-400">
          <span>部品 {metrics.totalNodes}</span>
          <span>配線 {metrics.totalWires}</span>
          <span>実効素子 {metrics.expandedGateCount}</span>
          {metrics.sequentialCount > 0 && (
            <span className="text-emerald-400">順序素子 {metrics.sequentialCount}</span>
          )}
          {metrics.customBlockCount > 0 && (
            <span className="text-sky-400">カスタムIC {metrics.customBlockCount}</span>
          )}
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-3">
          {matchedGroups.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[11px] font-medium text-slate-500">
                機能エリア ({matchedGroups.length})
              </div>
              <div className="space-y-0.5">
                {matchedGroups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      onSelectGroup(g.id);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left hover:bg-[#1B2435] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Layers className="w-4 h-4 text-sky-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-100 truncate">
                          {g.title}
                        </div>
                        {g.memo && (
                          <div className="text-[11px] text-slate-400 truncate">
                            {g.memo}
                          </div>
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono-tabular text-slate-500 shrink-0">
                      ({g.x}, {g.y})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="px-2.5 py-1 text-[11px] font-medium text-slate-500">
              部品 ({matchedNodes.length})
            </div>
            {matchedNodes.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-slate-500">
                該当する部品が見つかりません
              </div>
            ) : (
              <div className="space-y-0.5">
                {matchedNodes.map((n) => {
                  const def = getNodeDefinition(n);
                  const val = nodeValues[n.id] ?? 0;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        onSelectNode(n.id);
                        onClose();
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left hover:bg-[#1B2435] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Cpu
                          className={`w-4 h-4 shrink-0 ${
                            val === 1 ? 'text-emerald-400' : 'text-slate-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-100 truncate">
                            {n.label || n.custom?.title || def.japaneseName}
                          </div>
                          <div className="text-[11px] font-mono-tabular text-slate-400">
                            {def.label} · ({n.x}, {n.y})
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-mono-tabular font-semibold ${
                          val === 1 ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {val}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
