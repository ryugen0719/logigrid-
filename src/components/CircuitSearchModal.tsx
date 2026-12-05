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
      className="fixed inset-0 z-50 flex items-start justify-center bg-[var(--scrim)] pt-[calc(3.5rem+var(--safe-top))] sm:pt-[calc(6rem+var(--safe-top))] pb-[calc(1rem+var(--safe-bottom))] pl-[calc(1rem+var(--safe-left))] pr-[calc(1rem+var(--safe-right))]"
      onClick={onClose}
      data-testid="circuit-search-modal"
    >
      <div
        className="w-full max-w-lg rounded-xl surface-floating border border-[var(--border-subtle)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="部品名・ゲート種別・エリア名で検索してジャンプ..."
            data-testid="circuit-search-input"
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
            aria-label="閉じる"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2 bg-[var(--surface-subtle)] border-b border-[var(--border-subtle)] flex items-center flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono-tabular text-[var(--text-muted)]">
          <span>部品 {metrics.totalNodes}</span>
          <span>配線 {metrics.totalWires}</span>
          <span>実効素子 {metrics.expandedGateCount}</span>
          {metrics.sequentialCount > 0 && (
            <span className="text-[var(--text-primary)]">順序素子 {metrics.sequentialCount}</span>
          )}
          {metrics.customBlockCount > 0 && (
            <span className="text-[var(--text-primary)]">カスタムIC {metrics.customBlockCount}</span>
          )}
        </div>

        <div className="max-h-[55vh] overflow-y-auto divide-y divide-[var(--border-divider)]">
          {matchedGroups.length > 0 && (
            <div className="py-2">
              <div className="px-4 py-1 text-[11px] font-medium text-[var(--text-muted)]">
                機能エリア ({matchedGroups.length})
              </div>
              <div>
                {matchedGroups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      onSelectGroup(g.id);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between gap-3 px-4 py-2 text-left hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Layers className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {g.title}
                        </div>
                        {g.memo && (
                          <div className="text-[11px] text-[var(--text-secondary)] truncate">
                            {g.memo}
                          </div>
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono-tabular text-[var(--text-muted)] shrink-0">
                      ({g.x}, {g.y})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="py-2">
            <div className="px-4 py-1 text-[11px] font-medium text-[var(--text-muted)]">
              部品 ({matchedNodes.length})
            </div>
            {matchedNodes.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
                該当する部品が見つかりません
              </div>
            ) : (
              <div>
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
                      className="w-full flex items-center justify-between gap-3 px-4 py-2 text-left hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Cpu
                          className={`w-4 h-4 shrink-0 ${
                            val === 1
                              ? 'text-[var(--signal-high-text)]'
                              : 'text-[var(--text-muted)]'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                            {n.label || n.custom?.title || def.japaneseName}
                          </div>
                          <div className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                            {def.label} · ({n.x}, {n.y})
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-mono-tabular font-semibold ${
                          val === 1
                            ? 'text-[var(--signal-high-text)]'
                            : 'text-[var(--text-muted)]'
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
