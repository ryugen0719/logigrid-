import React, { useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { CustomBlockLibraryItem, GateType, ThemeMode } from '../types/circuit';
import { GATE_DEFINITIONS, GATE_ORDER } from '../utils/gates';
import { CANVAS_THEMES } from '../utils/theme';
import { GateSymbol } from './GateSymbol';

interface ComponentPaletteProps {
  customLibrary: CustomBlockLibraryItem[];
  theme: ThemeMode;
  onAddGate: (type: GateType) => void;
  onAddCustomBlock: (item: CustomBlockLibraryItem) => void;
  onDeleteCustomBlock: (id: string) => void;
  onDragStartGate: (type: GateType | null) => void;
  onPointerDropGate: (type: GateType, clientX: number, clientY: number) => void;
}

type PaletteCategory = 'all' | 'io' | 'basic' | 'advanced' | 'custom';

interface DragGhost {
  type: GateType;
  x: number;
  y: number;
}

export function ComponentPalette({
  customLibrary,
  theme,
  onAddGate,
  onAddCustomBlock,
  onDeleteCustomBlock,
  onDragStartGate,
  onPointerDropGate,
}: ComponentPaletteProps) {
  const [category, setCategory] = useState<PaletteCategory>('all');
  const [ghost, setGhost] = useState<DragGhost | null>(null);
  const paletteTokens = CANVAS_THEMES[theme];
  const dragStateRef = useRef<{
    type: GateType;
    pointerId: number;
    startX: number;
    startY: number;
    draggingOut: boolean;
  } | null>(null);

  const visibleGates = GATE_ORDER.filter((type) => {
    const cat = GATE_DEFINITIONS[type].category;
    if (category === 'all') return true;
    if (category === 'io') return cat === 'io';
    if (category === 'basic') return cat === 'basic';
    if (category === 'advanced') return cat === 'advanced';
    return false;
  });

  const handleItemPointerDown = (e: React.PointerEvent, type: GateType) => {
    if (e.button === 2) return;
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    dragStateRef.current = {
      type,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      draggingOut: false,
    };
  };

  const handleItemPointerMove = (e: React.PointerEvent) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (!state.draggingOut && dy < -26 && Math.abs(dy) > Math.abs(dx) * 1.15) {
      state.draggingOut = true;
      onDragStartGate(state.type);
      setGhost({ type: state.type, x: e.clientX, y: e.clientY });
    } else if (state.draggingOut) {
      setGhost({ type: state.type, x: e.clientX, y: e.clientY });
    }
  };

  const handleItemPointerUpOrCancel = (e: React.PointerEvent) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    if (state.draggingOut) {
      setGhost(null);
      onDragStartGate(null);
      if (e.type === 'pointerup') {
        onPointerDropGate(state.type, e.clientX, e.clientY);
      }
    }
  };

  const tabs: { id: PaletteCategory; label: string }[] = [
    { id: 'all', label: 'すべて' },
    { id: 'io', label: '入出力' },
    { id: 'basic', label: '基本ゲート' },
    { id: 'advanced', label: '応用・IC' },
    { id: 'custom', label: `マイIC (${customLibrary.length})` },
  ];

  return (
    <>
      <section
        aria-label="論理ゲートパレット"
        className="shrink-0 z-30 bg-[var(--surface-panel)] border-t border-[var(--border-subtle)] px-2 sm:px-4 pt-1.5 pb-2"
      >
        {/* Flat underline category tabs */}
        <div className="flex items-center justify-between gap-2 mb-1.5 border-b border-[var(--border-divider)]">
          <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
            {tabs.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`palette-tab-${tab.id}`}
                  onClick={() => setCategory(tab.id)}
                  className={`h-7 px-2.5 text-[11px] font-medium border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <span className="hidden md:inline text-[11px] text-[var(--text-muted)] whitespace-nowrap pb-1">
            タップまたはドラッグで配置
          </span>
        </div>

        {/* Standard & Advanced Gates */}
        {category !== 'custom' && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {visibleGates.map((type) => {
              const def = GATE_DEFINITIONS[type];
              const isIo = def.category === 'io';

              return (
                <button
                  key={type}
                  type="button"
                  draggable
                  data-testid={`palette-${type}`}
                  aria-label={`${def.japaneseName}を追加`}
                  onClick={() => onAddGate(type)}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/logigrid-gate', type);
                    e.dataTransfer.effectAllowed = 'copy';
                    onDragStartGate(type);
                  }}
                  onDragEnd={() => onDragStartGate(null)}
                  onPointerDown={(e) => handleItemPointerDown(e, type)}
                  onPointerMove={handleItemPointerMove}
                  onPointerUp={handleItemPointerUpOrCancel}
                  onPointerCancel={handleItemPointerUpOrCancel}
                  className="group relative flex flex-col items-center justify-center shrink-0 min-w-[66px] sm:min-w-[74px] h-[54px] px-2 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors cursor-grab active:cursor-grabbing"
                >
                  <GateSymbol
                    type={type}
                    width={34}
                    height={21}
                    className="w-[34px] h-[21px]"
                    strokeColor={
                      isIo
                        ? paletteTokens.signalHigh
                        : paletteTokens.gateSymbolIdle
                    }
                  />
                  <span className="text-[10px] font-medium font-mono-tabular text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] leading-none mt-1.5 whitespace-nowrap">
                    {def.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Saved Reusable Custom IC Library */}
        {category === 'custom' && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 min-h-[54px]">
            {customLibrary.length === 0 ? (
              <div className="text-xs text-[var(--text-muted)] px-2 py-2">
                複数の部品を「1ブロック化」→「マイICライブラリに保存」するとここに並びます。
              </div>
            ) : (
              customLibrary.map((item) => (
                <div
                  key={item.id}
                  data-testid={`custom-lib-${item.id}`}
                  className="shrink-0 flex items-center gap-1 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] pl-2.5 pr-1 h-[54px] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onAddCustomBlock(item)}
                    className="flex flex-col items-start justify-center text-left min-w-[92px] max-w-[144px] h-full cursor-pointer"
                    title={`${item.title} をキャンバスに配置`}
                  >
                    <span className="text-xs font-semibold text-[var(--text-primary)] truncate w-full">
                      {item.title}
                    </span>
                    <span className="text-[10px] font-mono-tabular text-[var(--text-muted)] mt-0.5">
                      IN:{item.block.inputs.length} · OUT:{item.block.outputs.length} ·{' '}
                      {item.block.nodes.length}部品
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteCustomBlock(item.id);
                    }}
                    aria-label={`${item.title}をライブラリから削除`}
                    className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* Touch drag ghost preview */}
      {ghost && (
        <div
          className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2 px-3 py-2 rounded-lg surface-floating border border-[var(--border-strong)] flex items-center gap-2"
          style={{ left: ghost.x, top: ghost.y - 36 }}
        >
          <GateSymbol
            type={ghost.type}
            width={34}
            height={22}
            strokeColor={paletteTokens.textPrimary}
          />
          <span className="text-xs font-semibold font-mono-tabular text-[var(--text-primary)]">
            {GATE_DEFINITIONS[ghost.type].label}
          </span>
        </div>
      )}
    </>
  );
}
